-- Fase 1. Para una base que ya tiene instalar.sql. Las bases nuevas no la necesitan: instalar.sql ya la incluye.
-- No borra ni cambia datos y se puede volver a ejecutar.
-- 1) Índices de dos relaciones y de los folios cobrados.  2) Un pedido de PORTAL se cobra una sola vez.
create index if not exists invitaciones_negocio on public.invitaciones(negocio_id);
create index if not exists miembros_usuario on public.miembros(user_id);
create index if not exists registros_pedidos on public.registros using gin ((datos->'peds')) where datos ? 'peds';

create or replace function public.pv_aplicar(p_neg uuid, yo public.miembros, o jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare
  k text := o->>'k'; v_id text := o->>'id'; d jsonb := o->'d'; r public.registros; hay boolean; vivo boolean;
  v bigint; t text; n numeric; resta numeric; folio text;
begin
  if k in ('miembro','baja') then
    if yo.rol <> 'admin' then return 'Solo el administrador cambia usuarios'; end if;
    if v_id::uuid = auth.uid() then return 'No puedes cambiar tu propio usuario'; end if;
    if k = 'baja' then update public.miembros set activo = false where negocio_id = p_neg and user_id = v_id::uuid;
    else update public.miembros set permisos = coalesce(o->'perm','{}') where negocio_id = p_neg and user_id = v_id::uuid; end if;
    return null;
  end if;
  if v_id is null or v_id !~ '^\w{1,60}$' then return 'Registro no válido'; end if;
  select * into r from public.registros where negocio_id = p_neg and id = v_id;
  hay := found; vivo := hay and not r.borrado;
  t := case when hay then r.datos->>'t' else d->>'t' end;

  if k = 'mov' then
    n := (o->>'n')::numeric;
    if not vivo or t <> 'p' then return 'El producto ya no existe'; end if;
    if n > 0 and not (public.pv_puede(yo,'inv') or public.pv_puede(yo,'gas') or public.pv_puede(yo,'fin'))
      then return 'Sin permiso para subir existencias'; end if;
    -- Movimiento que regresa mercancía de algo borrado: solo cuenta la primera vez.
    if o ? 'ref' and not exists (select 1 from public.registros where negocio_id = p_neg and id = o->>'ref' and not borrado)
      then return null; end if;
    d := jsonb_set(r.datos, '{s}', to_jsonb(coalesce((r.datos->>'s')::numeric, 0) + n));
    insert into public.movimientos(negocio_id, op, producto, cantidad, user_id) values (p_neg, o->>'op', v_id, n, auth.uid());

  elsif k = 'set' then
    if d is null or jsonb_typeof(d) <> 'object' or d->>'t' is distinct from t then return 'Registro no válido'; end if;
    if t = 'v' then
      if vivo and not public.pv_puede(yo,'fin') then return 'Sin permiso para cambiar ventas'; end if;
      if hay and r.borrado and yo.rol <> 'admin' then return 'Esa venta fue borrada'; end if;
      if not vivo then
        if d ? 'entrega' then if not public.pv_puede(yo,'enc') then return 'Sin permiso para encargos'; end if;
        elsif d->>'pago' = 'Fiado' and not public.pv_puede(yo,'fiado') then return 'Sin permiso para vender fiado'; end if;
        if yo.rol <> 'admin' then d := d || jsonb_build_object('vendedor', yo.nombre); end if;
        if not public.pv_ve_costos(yo) then d := public.pv_costear(p_neg, d); end if;
        -- Un pedido de PORTAL se cobra una sola vez. pv_sincronizar ya puso en fila a las cajas de este negocio.
        if d ? 'peds' then
          if jsonb_typeof(d->'peds') <> 'array' then return 'Pedido no válido'; end if;
          select x into folio from jsonb_array_elements_text(d->'peds') x where exists (select 1 from public.registros
            where negocio_id = p_neg and id <> v_id and not borrado and datos->>'t' = 'v' and datos ? 'peds' and datos->'peds' ? x) limit 1;
          if folio is not null then return 'El pedido ' || folio || ' ya se cobró en otra venta. Esta venta no se guardó: devuelve el dinero al cliente'; end if;
        end if;
      else
        -- El folio del pedido no cambia después de guardar la venta.
        d := (d - 'peds') || case when r.datos ? 'peds' then jsonb_build_object('peds', r.datos->'peds') else '{}' end;
      end if;
    elsif t = 'p' then
      if not (public.pv_puede(yo,'inv') or (vivo and public.pv_puede(yo,'gas'))) then return 'Sin permiso para cambiar productos'; end if;
      -- La existencia solo cambia con movimientos, para que dos cajas no se pisen.
      d := d || jsonb_build_object('s', case when vivo then coalesce((r.datos->>'s')::numeric,0) else 0 end);
      -- El precio de un producto que ya existe solo lo cambia un administrador; los demás lo proponen.
      if vivo and yo.rol <> 'admin' then d := d || jsonb_build_object('precio', r.datos->'precio', 'may', r.datos->'may'); end if;
    elsif t = 'g' then if not public.pv_puede(yo,'gas') then return 'Sin permiso para gastos'; end if;
    elsif t in ('r','o') then if not public.pv_puede(yo,'gas') then return 'Sin permiso para compras'; end if;
    elsif t = 'b' then
      -- Bitácora: solo se agrega, y el autor y la hora los pone el servidor.
      if hay and yo.rol <> 'admin' then return 'La bitácora no se modifica'; end if;
      if hay then return null; end if;
      d := d || jsonb_build_object('u', yo.nombre, 'fs', floor(extract(epoch from now()) * 1000));
    elsif t in ('a','j') then
      if not public.pv_puede(yo,'fin') then return 'Sin permiso para caja'; end if;
      if vivo then return 'Los movimientos de caja no se modifican'; end if;
    elsif t = 'f' then
      if not public.pv_puede(yo,'inv') then return 'Sin permiso para el catálogo maestro'; end if;
      if coalesce(trim(d->>'n'),'') = '' then return 'La ficha necesita nombre'; end if;
    elsif t = 'q' then
      -- Una cotización no se reescribe: solo se puede comprobar o anular.
      if not public.pv_puede(yo,'inv') then return 'Sin permiso para cotizaciones'; end if;
      if vivo then
        if (d - 'tipo' - 'ver' - 'anul') is distinct from (r.datos - 'tipo' - 'ver' - 'anul') then return 'Las cotizaciones guardadas no se modifican'; end if;
      else
        n := (d->>'precio')::numeric;
        if n is null or n <= 0 or n > 10000000 then return 'El precio de la cotización no es válido'; end if;
        if not exists (select 1 from public.registros where negocio_id = p_neg and id = d->>'fid' and datos->>'t' = 'f' and not borrado) then return 'La ficha de esa cotización no existe'; end if;
        d := d || jsonb_build_object('u', yo.nombre);
      end if;
      if d->>'tipo' not in ('comp','pub','est') then return 'Tipo de precio no válido'; end if;
    elsif t in ('i','h') then
      -- Historia: solo se agrega.
      if not (public.pv_puede(yo,'inv') or (t = 'h' and public.pv_puede(yo,'gas'))) then return 'Sin permiso para investigaciones'; end if;
      if hay then return null; end if;
      d := d || jsonb_build_object('u', yo.nombre);
    elsif t = 'x' then
      if not public.pv_puede(yo,'inv') then return 'Sin permiso para proponer precios'; end if;
      n := (d->>'precio')::numeric;
      if n is null or n <= 0 or n > 10000000 then return 'El precio propuesto no es válido'; end if;
      if yo.rol <> 'admin' then
        if hay or d->>'est' <> 'pend' then return 'Solo el administrador aprueba precios'; end if;
        d := d || jsonb_build_object('u', yo.nombre);
      end if;
    elsif t = 'c' then if not public.pv_puede(yo,'fin') then return 'Sin permiso para corte de caja'; end if;
    elsif t = 'l' then null; -- directorio de clientes: lo usan todos
    elsif t in ('k','m','n') then if yo.rol <> 'admin' then return 'Solo el administrador puede hacer eso'; end if;
    else return 'Registro no válido'; end if;

  elsif k = 'abono' then
    if not public.pv_puede(yo,'fin') then return 'Sin permiso para abonos'; end if;
    if not vivo or t <> 'v' then return 'La cuenta ya no existe'; end if;
    select (r.datos->>'total')::numeric - coalesce(sum((x->>'monto')::numeric),0) into resta
      from jsonb_array_elements(coalesce(r.datos->'abonos','[]')) x;
    n := least((o->'a'->>'monto')::numeric, resta);
    if n is null or n <= 0 then return 'Esa cuenta ya estaba pagada'; end if;
    d := jsonb_set(r.datos, '{abonos}', coalesce(r.datos->'abonos','[]') || jsonb_build_array(o->'a' || jsonb_build_object('monto', n)));

  elsif k = 'entregar' then
    if not public.pv_puede(yo,'enc') then return 'Sin permiso para encargos'; end if;
    if not vivo or t <> 'v' then return 'El encargo ya no existe'; end if;
    d := r.datos || '{"entregado":true}';

  elsif k = 'del' then
    if not vivo then return null; end if;
    if not (case t when 'v' then public.pv_puede(yo,'fin') when 'c' then public.pv_puede(yo,'fin') when 'j' then public.pv_puede(yo,'fin') when 'a' then false when 'b' then false when 'f' then false when 'q' then false when 'i' then false when 'h' then false when 'x' then false when 'r' then public.pv_puede(yo,'gas') when 'o' then public.pv_puede(yo,'gas')
      when 'p' then public.pv_puede(yo,'inv') when 'g' then public.pv_puede(yo,'gas') when 'l' then true else yo.rol = 'admin' end)
      then return 'Sin permiso para borrar'; end if;
    d := r.datos;
  else return 'Operación desconocida'; end if;

  update public.negocios set version = version + 1 where id = p_neg returning version into v;
  insert into public.registros values (p_neg, v_id, d, k = 'del', v)
    on conflict (negocio_id, id) do update set datos = excluded.datos, borrado = excluded.borrado, version = excluded.version;
  return null;
exception when invalid_text_representation or numeric_value_out_of_range or check_violation then
  return 'Dato no válido';
end $$;
revoke all on function public.pv_aplicar(uuid, public.miembros, jsonb) from public, anon, authenticated;

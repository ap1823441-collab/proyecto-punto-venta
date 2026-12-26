-- Segunda etapa: tareas, incidencias y clientes. Para una base que ya tiene la migración 004.
-- Las bases nuevas no la necesitan: instalar.sql ya la incluye.
-- No crea tablas, no borra ni cambia datos y se puede volver a ejecutar. Solo cambia funciones:
-- 1) pv_aplicar acepta el tipo w (tarea o incidencia) y la operación «avance»; liga cada venta a su cliente y revisa los puntos canjeados.
-- 2) pv_sincronizar oculta tareas ajenas y avisa a la app, con «esq», que el servidor ya admite lo nuevo.
-- Puntos de un cliente: 1 por cada $10 de ventas pagadas, menos los canjes.
-- Sale de las ventas guardadas; no hay un saldo aparte que se pueda descuadrar.
create or replace function public.pv_puntos(p_neg uuid, p_cid text, p_nombre text, p_sin text default '') returns numeric
language plpgsql stable security definer set search_path = '' as $$
declare l public.registros; nombres text[]; tot numeric;
begin
  select * into l from public.registros where negocio_id = p_neg and id = p_cid and not borrado and datos->>'t' = 'l';
  if not found and coalesce(trim(p_nombre),'') <> '' then
    select * into l from public.registros where negocio_id = p_neg and not borrado and datos->>'t' = 'l'
      and (lower(datos->>'n') = lower(trim(p_nombre)) or lower(trim(p_nombre)) in (select lower(x) from jsonb_array_elements_text(coalesce(datos->'ant','[]')) x))
      order by lower(datos->>'n') = lower(trim(p_nombre)) desc, id limit 1;
  end if;
  nombres := array[lower(trim(coalesce(l.datos->>'n', p_nombre)))] || array(select lower(x) from jsonb_array_elements_text(coalesce(l.datos->'ant','[]')) x);
  select coalesce(sum(case when v.datos->>'pago' is distinct from 'Fiado'
      or (v.datos->>'total')::numeric - coalesce((select sum((x->>'monto')::numeric) from jsonb_array_elements(coalesce(v.datos->'abonos','[]')) x),0) <= 0
      then floor((v.datos->>'total')::numeric / 10) else 0 end - coalesce((v.datos->>'canje')::numeric,0)), 0) into tot
    from public.registros v where v.negocio_id = p_neg and not v.borrado and v.datos->>'t' = 'v' and v.id <> p_sin
      and (v.datos->>'cid' = l.id or (lower(trim(v.datos->>'cliente')) = any(nombres) and coalesce(v.datos->>'cliente','') <> ''
        and not exists (select 1 from public.registros c where c.negocio_id = p_neg and c.id = v.datos->>'cid' and not c.borrado and c.datos->>'t' = 'l')));
  return tot;
end $$;

-- ¿Quién ve una tarea o incidencia? El administrador, quien la creó, quien la tiene asignada y, si es tarea sin asignar, todos.
create or replace function public.pv_ve_tarea(m public.miembros, d jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select m.rol = 'admin' or d->>'porid' = m.user_id::text or d->>'resp' = m.user_id::text or (d->>'tipo' = 'tarea' and coalesce(d->>'resp','') = '')
$$;

-- Aplica una operación. Devuelve null si se aceptó, o el motivo del rechazo.
create or replace function public.pv_aplicar(p_neg uuid, yo public.miembros, o jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare
  k text := o->>'k'; v_id text := o->>'id'; d jsonb := o->'d'; r public.registros; hay boolean; vivo boolean;
  v bigint; t text; n numeric; resta numeric; folio text; revisar text;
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
        d := d - 'rev';
        if coalesce((d->>'canje')::numeric, 0) not in (0, 50) then return 'Canje de puntos no válido'; end if;
        -- El dinero ya se recibió: si los puntos no alcanzan, la venta se guarda y queda una incidencia por revisar.
        if coalesce((d->>'canje')::numeric, 0) > 0 and public.pv_puntos(p_neg, d->>'cid', d->>'cliente', v_id) < (d->>'canje')::numeric then
          revisar := 'Se canjearon ' || (d->>'canje') || ' puntos y el cliente no los tenía';
          d := d || jsonb_build_object('rev', revisar);
        end if;
        if d ? 'peds' then
          if jsonb_typeof(d->'peds') <> 'array' then return 'Pedido no válido'; end if;
          select x into folio from jsonb_array_elements_text(d->'peds') x where exists (select 1 from public.registros
            where negocio_id = p_neg and id <> v_id and not borrado and datos->>'t' = 'v' and datos ? 'peds' and datos->'peds' ? x) limit 1;
          if folio is not null then return 'El pedido ' || folio || ' ya se cobró en otra venta. Esta venta no se guardó: devuelve el dinero al cliente'; end if;
        end if;
      else
        -- El folio del pedido no cambia después de guardar la venta.
        d := (d - 'peds') || case when r.datos ? 'peds' then jsonb_build_object('peds', r.datos->'peds') else '{}' end;
        -- Tampoco los puntos usados ni el cliente ligado.
        d := (d - 'canje' - 'cid' - 'rev') || coalesce((select jsonb_object_agg(key, value) from jsonb_each(r.datos) where key in ('canje','cid','rev')), '{}');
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
    elsif t = 'w' then
      -- Tareas e incidencias. Los avances van por «avance»; aquí solo se crean o las corrige un administrador.
      if vivo and yo.rol <> 'admin' then return 'Solo el administrador cambia una tarea ya creada'; end if;
      if coalesce(trim(d->>'n'),'') = '' or length(d->>'n') > 120 then return 'Escribe de qué se trata'; end if;
      if length(coalesce(d->>'det','')) > 1000 then return 'El detalle es demasiado largo'; end if;
      if coalesce(d->>'tipo','') not in ('tarea','inc') or coalesce(d->>'vence','') !~ '^(\d{4}-\d\d-\d\d)?$' then return 'Registro no válido'; end if;
      if coalesce(d->>'resp','') <> '' then
        if yo.rol <> 'admin' and d->>'resp' <> yo.user_id::text then return 'Solo el administrador asigna tareas a otra persona'; end if;
        select nombre into folio from public.miembros where negocio_id = p_neg and user_id::text = d->>'resp' and activo;
        if folio is null then return 'Esa persona ya no está en el negocio'; end if;
        d := d || jsonb_build_object('respn', folio);
      else d := d || '{"resp":"","respn":""}'; end if;
      if vivo then d := d || jsonb_build_object('por', r.datos->'por', 'porid', r.datos->'porid', 'f', r.datos->'f', 'nts', r.datos->'nts', 'est', r.datos->'est', 'fin', r.datos->'fin');
      else d := d || jsonb_build_object('por', yo.nombre, 'porid', yo.user_id, 'est', 'pend', 'fin', 0, 'nts', '[]'::jsonb); end if;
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

  elsif k = 'avance' then
    if not vivo or t <> 'w' then return 'La tarea ya no existe'; end if;
    if not public.pv_ve_tarea(yo, r.datos) then return 'Esa tarea no es tuya'; end if;
    folio := coalesce(o->'a'->>'est', r.datos->>'est');
    if folio not in ('pend','proc','hecha','canc') then return 'Registro no válido'; end if;
    if yo.rol <> 'admin' and (folio = 'canc' or r.datos->>'est' in ('hecha','canc')) then return 'Solo el administrador puede hacer eso'; end if;
    if length(coalesce(o->'a'->>'x','')) > 500 then return 'La nota es demasiado larga'; end if;
    if r.datos->>'tipo' = 'inc' and folio = 'hecha' and coalesce(trim(o->'a'->>'x'),'') = '' then return 'Escribe cómo se resolvió'; end if;
    d := r.datos || jsonb_build_object('est', folio, 'fin', case when folio in ('hecha','canc') then floor(extract(epoch from now()) * 1000) else 0 end,
      'nts', coalesce(r.datos->'nts','[]') || jsonb_build_array(jsonb_build_object('f', floor(extract(epoch from now()) * 1000), 'u', yo.nombre, 'est', folio, 'x', coalesce(o->'a'->>'x',''))));
    -- Quien toma una tarea sin asignar se queda con ella.
    if yo.rol <> 'admin' and coalesce(r.datos->>'resp','') = '' and r.datos->>'tipo' = 'tarea' then d := d || jsonb_build_object('resp', yo.user_id, 'respn', yo.nombre); end if;

  elsif k = 'del' then
    if not vivo then return null; end if;
    if not (case t when 'v' then public.pv_puede(yo,'fin') when 'c' then public.pv_puede(yo,'fin') when 'j' then public.pv_puede(yo,'fin') when 'a' then false when 'b' then false when 'f' then false when 'q' then false when 'i' then false when 'h' then false when 'x' then false when 'w' then false when 'r' then public.pv_puede(yo,'gas') when 'o' then public.pv_puede(yo,'gas')
      when 'p' then public.pv_puede(yo,'inv') when 'g' then public.pv_puede(yo,'gas') when 'l' then true else yo.rol = 'admin' end)
      then return 'Sin permiso para borrar'; end if;
    d := r.datos;
  else return 'Operación desconocida'; end if;

  update public.negocios set version = version + 1 where id = p_neg returning version into v;
  insert into public.registros values (p_neg, v_id, d, k = 'del', v)
    on conflict (negocio_id, id) do update set datos = excluded.datos, borrado = excluded.borrado, version = excluded.version;
  if revisar is not null then
    update public.negocios set version = version + 1 where id = p_neg returning version into v;
    insert into public.registros values (p_neg, 'wr' || md5(v_id), jsonb_build_object('t','w','tipo','inc','n','Revisar los puntos de una venta','det',revisar || '. La venta sí se guardó.',
      'resp','','respn','','vence','','est','pend','fin',0,'nts','[]'::jsonb,'por','Sistema','porid','','f',floor(extract(epoch from now()) * 1000),'ref',jsonb_build_object('id',v_id,'n','Venta de ' || coalesce(d->>'vendedor',''))), false, v)
      on conflict do nothing;
  end if;
  return null;
exception when invalid_text_representation or numeric_value_out_of_range or check_violation then
  return 'Dato no válido';
end $$;

-- Sube los cambios de un equipo y le entrega lo nuevo de los demás.
create or replace function public.pv_sincronizar(p_negocio uuid, p_desde bigint, p_ops jsonb default '[]') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare yo public.miembros; o jsonb; motivo text; malas jsonb := '[]'; regs jsonb; hasta bigint; tope bigint; c int;
begin
  -- Este bloqueo pone en fila a las cajas del mismo negocio (no a las de otros).
  if jsonb_array_length(p_ops) > 0 then perform 1 from public.negocios where id = p_negocio for update;
  else perform 1 from public.negocios where id = p_negocio for share; end if;
  select * into yo from public.miembros where negocio_id = p_negocio and user_id = auth.uid() and activo;
  if not found then raise exception 'SIN_ACCESO'; end if;
  if jsonb_array_length(p_ops) > 1000 then raise exception 'Demasiados cambios juntos'; end if;

  for o in select value from jsonb_array_elements(p_ops) loop
    if coalesce(o->>'op','') = '' then continue; end if;
    insert into public.operaciones(negocio_id, op, user_id) values (p_negocio, o->>'op', auth.uid()) on conflict do nothing;
    if not found then continue; end if;
    motivo := public.pv_aplicar(p_negocio, yo, o);
    if motivo is not null then malas := malas || jsonb_build_array(jsonb_build_object('op', o->>'op', 'id', o->>'id', 'motivo', motivo)); end if;
  end loop;

  select version into tope from public.negocios where id = p_negocio;
  select count(*), max(version), coalesce(jsonb_agg(jsonb_build_object('id', id, 'd', case when borrado or oculto then null when public.pv_ve_costos(yo) then datos else public.pv_sin_costos(datos) end) order by version), '[]')
    into c, hasta, regs
    from (select id, datos, borrado, version,
            (datos->>'t' in ('g','r','o') and not public.pv_puede(yo,'gas') and not public.pv_puede(yo,'fin'))
            or (datos->>'t' in ('f','q','i','h','x') and not public.pv_puede(yo,'inv'))
            or (datos->>'t' in ('c','a','j') and not public.pv_puede(yo,'fin')) or (datos->>'t' = 'b' and yo.rol <> 'admin' and not public.pv_puede(yo,'inv'))
            or (datos->>'t' = 'w' and not public.pv_ve_tarea(yo, datos)) as oculto
          from public.registros where negocio_id = p_negocio and version > p_desde order by version limit 1000) x;
  return jsonb_build_object(
    'version', case when c = 1000 then hasta else tope end, 'mas', c = 1000, 'registros', regs, 'rechazadas', malas, 'esq', 5,
    'yo', jsonb_build_object('id', yo.user_id, 'n', yo.nombre, 'rol', yo.rol, 'perm', yo.permisos),
    'miembros', (select coalesce(jsonb_agg(jsonb_build_object('id', user_id, 'n', nombre, 'rol', rol, 'perm', permisos)), '[]')
       from public.miembros where negocio_id = p_negocio and activo and (yo.rol = 'admin' or user_id = auth.uid())));
end $$;

revoke all on function public.pv_puntos(uuid,text,text,text), public.pv_ve_tarea(public.miembros,jsonb),
  public.pv_aplicar(uuid,public.miembros,jsonb), public.pv_sincronizar(uuid,bigint,jsonb) from public, anon, authenticated;
grant execute on function public.pv_sincronizar(uuid,bigint,jsonb) to authenticated;
notify pgrst, 'reload schema';

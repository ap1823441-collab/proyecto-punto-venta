import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { createProduct, getProducts, getStaffOrganizations, updateProduct, type Product, type ProductInput, type StaffOrganization } from "./api";
import { getSupabaseClient } from "./supabase";

function money(cents: number | string) {
  const value = Number(cents) / 100;
  return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(value);
}

function toCents(value: string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed * 100) : null;
}

export function StaffPage() {
  const [supabase, setSupabase] = useState<SupabaseClient | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [organizations, setOrganizations] = useState<StaffOrganization[]>([]);
  const [organizationId, setOrganizationId] = useState("");
  const [products, setProducts] = useState<Product[]>([]);
  const [search, setSearch] = useState("");
  const [showProductForm, setShowProductForm] = useState(false);
  const [sku, setSku] = useState("");
  const [barcode, setBarcode] = useState("");
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("0");
  const [trackInventory, setTrackInventory] = useState(true);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    try {
      const client = getSupabaseClient();
      setSupabase(client);
      client.auth.getSession()
        .then(({ data }) => setSession(data.session))
        .catch(() => setError("No pudimos recuperar tu sesión."))
        .finally(() => setReady(true));
      const { data: listener } = client.auth.onAuthStateChange((_event, nextSession) => {
        setSession(nextSession);
      });
      return () => listener.subscription.unsubscribe();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No pudimos configurar el acceso.");
      setReady(true);
    }
  }, []);

  useEffect(() => {
    if (!session) {
      setOrganizations([]);
      setOrganizationId("");
      setProducts([]);
      return;
    }
    let active = true;
    setLoading(true);
    setError("");
    getStaffOrganizations(session.access_token)
      .then(({ organizations: rows }) => {
        if (!active) return;
        setOrganizations(rows);
        setOrganizationId((current) => rows.some((item) => item.id === current) ? current : rows[0]?.id ?? "");
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "No pudimos cargar tus negocios.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [session?.access_token]);

  useEffect(() => {
    if (!session || !organizationId) {
      setProducts([]);
      return;
    }
    let active = true;
    setLoading(true);
    getProducts(session.access_token, organizationId, search)
      .then(({ products: rows }) => { if (active) setProducts(rows); })
      .catch((reason: unknown) => { if (active) setError(reason instanceof Error ? reason.message : "No pudimos cargar productos."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [session?.access_token, organizationId, search]);

  const selectedOrganization = useMemo(
    () => organizations.find((item) => item.id === organizationId) ?? null,
    [organizations, organizationId]
  );
  const canEditProducts = selectedOrganization
    ? ["owner", "admin", "manager"].includes(selectedOrganization.role)
    : false;

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setError("");
    setMessage("");
    setSaving(true);
    try {
      const { error: authError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (authError) throw authError;
      setPassword("");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo iniciar sesión.");
    } finally {
      setSaving(false);
    }
  }

  async function signOut() {
    if (!supabase) return;
    setError("");
    const { error: authError } = await supabase.auth.signOut();
    if (authError) setError("No pudimos cerrar la sesión. Intenta de nuevo.");
  }

  async function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !organizationId) return;
    const cents = toCents(price);
    const stockQuantity = Number(stock);
    if (cents === null || !Number.isSafeInteger(stockQuantity) || stockQuantity < 0) {
      setError("Revisa el precio y la existencia.");
      return;
    }
    const product: ProductInput = {
      sku: sku.trim(),
      barcode: barcode.trim() || null,
      name: name.trim(),
      priceCents: cents,
      taxBps: 0,
      priceIncludesTax: true,
      trackInventory,
      stockQuantity: trackInventory ? stockQuantity : 0
    };
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await createProduct(session.access_token, organizationId, product);
      setSku("");
      setBarcode("");
      setName("");
      setPrice("");
      setStock("0");
      setShowProductForm(false);
      setMessage("Producto guardado.");
      const { products: rows } = await getProducts(session.access_token, organizationId, search);
      setProducts(rows);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No pudimos guardar el producto.");
    } finally {
      setSaving(false);
    }
  }

  async function deactivate(product: Product) {
    if (!session || !organizationId) return;
    setError("");
    try {
      await updateProduct(session.access_token, organizationId, product.id, { active: false });
      setProducts((current) => current.filter((item) => item.id !== product.id));
      setMessage("Producto desactivado. Se conservan sus datos históricos.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No pudimos desactivar el producto.");
    }
  }

  if (!ready) {
    return <main className="staff-page"><div className="staff-loading" role="status">Cargando acceso…</div></main>;
  }

  if (!session) {
    return (
      <main className="staff-page">
        <div className="staff-wrap">
          <header className="staff-header">
            <a className="brand" href="/" aria-label="PALOMINA POS inicio"><span className="brand-mark">P</span><span>PALOMINA <small>POS</small></span></a>
            <a className="staff-home-link" href="/">Inicio</a>
          </header>
          <section className="staff-auth-card">
            <p className="eyebrow">ACCESO PARA EL EQUIPO</p>
            <h1>Inicia sesión</h1>
            <p className="staff-copy">Accede con la cuenta que te asignó la administración de tu negocio.</p>
            <form onSubmit={signIn}>
              <label className="field-label" htmlFor="staff-email">Correo electrónico</label>
              <input id="staff-email" type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)} />
              <label className="field-label staff-password-label" htmlFor="staff-password">Contraseña</label>
              <input id="staff-password" type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
              {error && <div className="form-error" role="alert">{error}</div>}
              <button className="button button-primary staff-submit" disabled={saving}>{saving ? "Entrando…" : "Entrar al punto de venta"}</button>
            </form>
            <p className="staff-security-note">El acceso se valida con Supabase. Si necesitas una cuenta, solicita el alta a la persona administradora.</p>
          </section>
          <footer className="feedback-footer"><span>PALOMINA POS</span><span>Acceso privado</span></footer>
        </div>
      </main>
    );
  }

  return (
    <main className="staff-page">
      <div className="staff-wrap">
        <header className="staff-header">
          <a className="brand" href="/" aria-label="PALOMINA POS inicio"><span className="brand-mark">P</span><span>PALOMINA <small>POS</small></span></a>
          <div className="staff-user">
            <span>{session.user.email}</span>
            <button className="button button-secondary staff-logout" onClick={signOut}>Cerrar sesión</button>
          </div>
        </header>

        <section className="staff-title-row">
          <div><p className="eyebrow">OPERACIÓN DEL NEGOCIO</p><h1>Catálogo de productos</h1><p className="staff-copy">Administra los productos y existencias de tu negocio.</p></div>
          {canEditProducts && <button className="button button-primary" onClick={() => setShowProductForm((value) => !value)}>{showProductForm ? "Cerrar formulario" : "Agregar producto"} <span>+</span></button>}
        </section>

        {organizations.length > 1 && (
          <label className="staff-org-switch">
            Negocio
            <select value={organizationId} onChange={(event) => setOrganizationId(event.target.value)}>
              {organizations.map((organization) => <option key={organization.id} value={organization.id}>{organization.name}</option>)}
            </select>
          </label>
        )}
        {organizations.length === 0 && !loading && (
          <section className="staff-empty-card">
            <h2>Tu cuenta aún no tiene un negocio asignado</h2>
            <p>Solicita a una persona administradora que active tu membresía en el negocio correcto.</p>
          </section>
        )}

        {showProductForm && canEditProducts && (
          <form className="product-form" onSubmit={saveProduct}>
            <div className="product-form-heading"><div><h2>Nuevo producto</h2><p>El precio se captura en pesos mexicanos.</p></div></div>
            <div className="product-fields">
              <label>SKU<input required maxLength={80} value={sku} onChange={(event) => setSku(event.target.value)} placeholder="EJ-001" /></label>
              <label>Nombre<input required maxLength={160} value={name} onChange={(event) => setName(event.target.value)} placeholder="Nombre del producto" /></label>
              <label>Código de barras<input maxLength={80} value={barcode} onChange={(event) => setBarcode(event.target.value)} placeholder="Opcional" /></label>
              <label>Precio (MXN)<input required type="number" min="0" step="0.01" inputMode="decimal" value={price} onChange={(event) => setPrice(event.target.value)} placeholder="0.00" /></label>
              <label>Existencia inicial<input type="number" min="0" step="1" value={stock} onChange={(event) => setStock(event.target.value)} disabled={!trackInventory} /></label>
              <label className="product-check"><input type="checkbox" checked={trackInventory} onChange={(event) => setTrackInventory(event.target.checked)} /> Controlar existencia</label>
            </div>
            <div className="product-form-actions">
              <span>El impuesto se puede configurar al habilitar ventas e impuestos.</span>
              <button className="button button-primary" disabled={saving}>{saving ? "Guardando…" : "Guardar producto"}</button>
            </div>
          </form>
        )}

        {error && <div className="form-error staff-message" role="alert">{error}</div>}
        {message && <div className="staff-success" role="status">{message}</div>}

        {selectedOrganization && (
          <section className="catalog-card">
            <div className="catalog-toolbar">
              <div><h2>{selectedOrganization.name}</h2><p>{selectedOrganization.role} · {products.length} producto(s) visible(s)</p></div>
              <label className="catalog-search"><span>Buscar</span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nombre, SKU o barras" /></label>
            </div>
            {loading ? <div className="staff-loading" role="status">Cargando catálogo…</div> : products.length === 0 ? (
              <div className="catalog-empty"><strong>No hay productos activos</strong><span>Agrega el primero para preparar el catálogo del negocio.</span></div>
            ) : (
              <div className="product-table-wrap"><table className="product-table">
                <thead><tr><th>Producto</th><th>SKU</th><th>Precio</th><th>Existencia</th>{canEditProducts && <th><span className="sr-only">Acciones</span></th>}</tr></thead>
                <tbody>{products.map((product) => <tr key={product.id}>
                  <td><strong>{product.name}</strong>{product.barcode && <small>{product.barcode}</small>}</td>
                  <td>{product.sku}</td>
                  <td className="price-cell">{money(product.priceCents)}</td>
                  <td>{product.trackInventory ? product.stockQuantity : "Sin control"}</td>
                  {canEditProducts && <td className="action-cell"><button className="text-button" onClick={() => void deactivate(product)}>Desactivar</button></td>}
                </tr>)}</tbody>
              </table></div>
            )}
          </section>
        )}
        <footer className="feedback-footer"><span>PALOMINA POS</span><span>{selectedOrganization?.name ?? "Acceso privado"}</span></footer>
      </div>
    </main>
  );
}

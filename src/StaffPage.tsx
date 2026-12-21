import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import {
  ApiError,
  checkoutSale,
  closeCashShift,
  createProduct,
  getCashShift,
  getFeedback,
  getProducts,
  getSales,
  getStaffOrganizations,
  openCashShift,
  updateFeedback,
  updateProduct,
  type CashShift,
  type CheckoutInput,
  type CustomerFeedback,
  type FeedbackStatus,
  type Product,
  type ProductInput,
  type SaleReceipt,
  type SaleSummary,
  type StaffOrganization
} from "./api";
import { getSupabaseClient } from "./supabase";
import { clearPendingCheckout, getPendingCheckoutOrganization, loadPendingCheckout, savePendingCheckout, type PendingCheckout } from "./pendingCheckout";

type CartLine = { product: Product; quantity: number };
type Totals = { subtotal: number; tax: number; total: number };

function money(cents: number | string) {
  const value = Number(cents) / 100;
  return new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(value);
}

function toCents(value: string) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed * 100) : null;
}

function lineTotals(product: Product, quantity: number): Totals {
  const gross = Number(product.priceCents) * quantity;
  const rate = Number(product.taxBps || 0);
  if (product.priceIncludesTax) {
    const tax = rate > 0 ? Math.round(gross * rate / (10000 + rate)) : 0;
    return { subtotal: gross - tax, tax, total: gross };
  }
  const tax = Math.round(gross * rate / 10000);
  return { subtotal: gross, tax, total: gross + tax };
}

function sumTotals(lines: CartLine[]): Totals {
  return lines.reduce<Totals>((sum, line) => {
    const current = lineTotals(line.product, line.quantity);
    return {
      subtotal: sum.subtotal + current.subtotal,
      tax: sum.tax + current.tax,
      total: sum.total + current.total
    };
  }, { subtotal: 0, tax: 0, total: 0 });
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("es-MX", {
    dateStyle: "short",
    timeStyle: "short"
  }).format(new Date(value));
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
  const [sales, setSales] = useState<SaleSummary[]>([]);
  const [feedback, setFeedback] = useState<CustomerFeedback[]>([]);
  const [feedbackFilter, setFeedbackFilter] = useState<"" | FeedbackStatus>("");
  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<string, { status: FeedbackStatus; response: string }>>({});
  const [cashShift, setCashShift] = useState<CashShift | null>(null);
  const [shiftLoading, setShiftLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "card" | "transfer">("cash");
  const [tendered, setTendered] = useState("");
  const [pendingCheckout, setPendingCheckout] = useState<PendingCheckout | null>(null);
  const [receipt, setReceipt] = useState<SaleReceipt | null>(null);
  const [showProductForm, setShowProductForm] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [sku, setSku] = useState("");
  const [barcode, setBarcode] = useState("");
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("0");
  const [taxRate, setTaxRate] = useState("0");
  const [priceIncludesTax, setPriceIncludesTax] = useState(true);
  const [openingCash, setOpeningCash] = useState("");
  const [countedCash, setCountedCash] = useState("");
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
      setSales([]);
      setCashShift(null);
      setCart([]);
      return;
    }
    let active = true;
    setLoading(true);
    setError("");
    getStaffOrganizations(session.access_token)
      .then(({ organizations: rows }) => {
        if (!active) return;
        setOrganizations(rows);
        const pendingOrganizationId = getPendingCheckoutOrganization(session.user.id, rows.map((item) => item.id));
        setOrganizationId((current) => pendingOrganizationId ??
          (rows.some((item) => item.id === current) ? current : rows[0]?.id ?? ""));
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
    setCart([]);
    setReceipt(null);
  }, [organizationId]);

  useEffect(() => {
    if (!session || !organizationId) {
      setPendingCheckout(null);
      return;
    }
    setPendingCheckout(loadPendingCheckout(session.user.id, organizationId));
  }, [session?.user.id, organizationId]);

  useEffect(() => {
    if (!session || !organizationId) {
      setPendingCheckout(null);
      return;
    }
    setPendingCheckout(loadPendingCheckout(session.user.id, organizationId));
  }, [session?.user.id, organizationId]);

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

  useEffect(() => {
    if (!session || !organizationId) {
      setCashShift(null);
      setSales([]);
      return;
    }
    let active = true;
    setShiftLoading(true);
    Promise.all([
      getCashShift(session.access_token, organizationId),
      getSales(session.access_token, organizationId).catch(() => ({ sales: [] }))
    ])
      .then(([shiftResult, saleResult]) => {
        if (!active) return;
        setCashShift(shiftResult.shift);
        setSales(saleResult.sales);
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "No pudimos cargar caja.");
      })
      .finally(() => {
        if (active) setShiftLoading(false);
      });
    return () => { active = false; };
  }, [session?.access_token, organizationId]);

  const selectedOrganization = useMemo(
    () => organizations.find((item) => item.id === organizationId) ?? null,
    [organizations, organizationId]
  );
  const canEditProducts = selectedOrganization
    ? ["owner", "admin", "manager"].includes(selectedOrganization.role)
    : false;
  const canSell = selectedOrganization
    ? ["owner", "admin", "manager", "cashier"].includes(selectedOrganization.role)
    : false;

  useEffect(() => {
    const canReviewFeedback = selectedOrganization
      ? ["owner", "admin", "manager"].includes(selectedOrganization.role)
      : false;
    if (!session || !organizationId || !canReviewFeedback) {
      setFeedback([]);
      return;
    }
    let active = true;
    getFeedback(session.access_token, organizationId, feedbackFilter)
      .then(({ feedback: rows }) => {
        if (!active) return;
        setFeedback(rows);
        setFeedbackDrafts(Object.fromEntries(rows.map((item) => [
          String(item.id),
          { status: item.status, response: item.staffResponse ?? "" }
        ])));
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "No pudimos cargar las opiniones.");
      });
    return () => { active = false; };
  }, [session?.access_token, organizationId, selectedOrganization?.role, feedbackFilter]);

  const totals = useMemo(() => sumTotals(cart), [cart]);
  const cashTenderedCents = toCents(tendered);
  const changeCents = paymentMethod === "cash" && cashTenderedCents !== null
    ? Math.max(0, cashTenderedCents - totals.total)
    : 0;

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
    } catch {
      setError("No pudimos iniciar sesión. Revisa el correo y la contraseña.");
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
    const taxPercent = Number(taxRate);
    const taxBps = Math.round(taxPercent * 100);
    if (cents === null || !Number.isSafeInteger(stockQuantity) || stockQuantity < 0 ||
        !Number.isFinite(taxPercent) || taxPercent < 0 || taxPercent > 100 || taxBps > 10000) {
      setError("Revisa el precio y la existencia.");
      return;
    }
    const product: ProductInput = {
      sku: sku.trim(),
      barcode: barcode.trim() || null,
      name: name.trim(),
      priceCents: cents,
      taxBps,
      priceIncludesTax,
      trackInventory,
      stockQuantity: trackInventory ? stockQuantity : 0
    };
    setSaving(true);
    setError("");
    setMessage("");
    try {
      if (editingProduct) {
        await updateProduct(session.access_token, organizationId, editingProduct.id, product);
      } else {
        await createProduct(session.access_token, organizationId, product);
      }
      setSku("");
      setBarcode("");
      setName("");
      setPrice("");
      setStock("0");
      setEditingProduct(null);
      setTaxRate("0");
      setPriceIncludesTax(true);
      setShowProductForm(false);
      setMessage(editingProduct ? "Producto actualizado." : "Producto guardado.");
      const { products: rows } = await getProducts(session.access_token, organizationId, search);
      setProducts(rows);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No pudimos guardar el producto.");
    } finally {
      setSaving(false);
    }
  }

  function editProduct(product: Product) {
    if (pendingCheckout) return;
    setEditingProduct(product);
    setSku(product.sku);
    setBarcode(product.barcode ?? "");
    setName(product.name);
    setPrice((Number(product.priceCents) / 100).toFixed(2));
    setStock(String(product.stockQuantity));
    setTaxRate((product.taxBps / 100).toString());
    setPriceIncludesTax(product.priceIncludesTax);
    setTrackInventory(product.trackInventory);
    setShowProductForm(true);
    setError("");
  }

  function cancelProductEdit() {
    setEditingProduct(null);
    setShowProductForm(false);
    setSku("");
    setBarcode("");
    setName("");
    setPrice("");
    setStock("0");
    setTaxRate("0");
    setPriceIncludesTax(true);
    setTrackInventory(true);
  }

  async function deactivate(product: Product) {
    if (!session || !organizationId) return;
    setError("");
    try {
      await updateProduct(session.access_token, organizationId, product.id, { active: false });
      setProducts((current) => current.filter((item) => item.id !== product.id));
      setCart((current) => current.filter((line) => line.product.id !== product.id));
      setMessage("Producto desactivado. Se conservan sus datos históricos.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No pudimos desactivar el producto.");
    }
  }

  function addToCart(product: Product) {
    if (!canSell || pendingCheckout) return;
    const currentQuantity = cart.find((line) => line.product.id === product.id)?.quantity ?? 0;
    const available = Number(product.stockQuantity);
    if (product.trackInventory && currentQuantity >= available) {
      setError("No puedes agregar más unidades que la existencia disponible.");
      return;
    }
    setError("");
    setReceipt(null);
    setCart((current) => {
      const existing = current.find((line) => line.product.id === product.id);
      return existing
        ? current.map((line) => line.product.id === product.id ? { ...line, quantity: line.quantity + 1 } : line)
        : [...current, { product, quantity: 1 }];
    });
  }

  function changeQuantity(product: Product, quantity: number) {
    if (pendingCheckout) return;
    setError("");
    setCart((current) => {
      if (quantity <= 0) return current.filter((line) => line.product.id !== product.id);
      if (product.trackInventory && quantity > Number(product.stockQuantity)) {
        setError("La cantidad supera la existencia disponible.");
        return current;
      }
      return current.map((line) => line.product.id === product.id ? { ...line, quantity } : line);
    });
  }

  async function startShift(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !organizationId) return;
    const amount = toCents(openingCash);
    if (amount === null || !Number.isSafeInteger(amount)) {
      setError("Ingresa un fondo inicial válido.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const { shift } = await openCashShift(session.access_token, organizationId, amount);
      setCashShift(shift);
      setCountedCash(openingCash);
      setOpeningCash("");
      setMessage("Turno de caja abierto.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No pudimos abrir caja.");
    } finally {
      setSaving(false);
    }
  }

  async function finishShift(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !organizationId || !cashShift) return;
    const amount = toCents(countedCash);
    if (amount === null || !Number.isSafeInteger(amount)) {
      setError("Ingresa el efectivo contado.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const { closing } = await closeCashShift(session.access_token, organizationId, cashShift.id, amount);
      setCashShift(null);
      setMessage(`Turno cerrado. Diferencia de caja: ${money(closing.difference_cash)}.`);
      setCart([]);
      setPendingCheckoutKey(null);
      setSales((await getSales(session.access_token, organizationId)).sales);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No pudimos cerrar caja.");
    } finally {
      setSaving(false);
    }
  }

  async function submitCheckout(pending: PendingCheckout) {
    if (!session) return;
    setSaving(true);
    setError("");
    setMessage("");
    let result: { sale: SaleReceipt };
    try {
      result = await checkoutSale(session.access_token, pending.organizationId, pending.input);
    } catch (reason) {
      const definitelyRejected = reason instanceof ApiError && [
        "CASH_SHIFT_REQUIRED",
        "INSUFFICIENT_STOCK",
        "PRODUCT_NOT_AVAILABLE",
        "PAYMENT_INSUFFICIENT",
        "PAYMENT_AMOUNT_MISMATCH",
        "INVALID_SALE",
        "SALE_NOT_ALLOWED"
      ].includes(reason.code);
      if (definitelyRejected) {
        clearPendingCheckout(session.user.id, pending.organizationId);
        setPendingCheckout((current) =>
          current?.input.idempotencyKey === pending.input.idempotencyKey ? null : current
        );
      }
      setError(reason instanceof Error ? reason.message : "No pudimos registrar la venta.");
      setSaving(false);
      return;
    }

    clearPendingCheckout(session.user.id, pending.organizationId);
    setPendingCheckout((current) =>
      current?.input.idempotencyKey === pending.input.idempotencyKey ? null : current
    );
    setReceipt(result.sale);
    setCart([]);
    setTendered("");
    setMessage("Venta registrada correctamente.");
    try {
      const [productResult, saleResult] = await Promise.all([
        getProducts(session.access_token, pending.organizationId, search),
        getSales(session.access_token, pending.organizationId)
      ]);
      if (organizationId === pending.organizationId) {
        setProducts(productResult.products);
        setSales(saleResult.sales);
      }
    } catch {
      setError("La venta quedó registrada; no pudimos actualizar el catálogo y las ventas.");
    } finally {
      setSaving(false);
    }
  }

  async function finishSale(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session || !organizationId) return;
    if (pendingCheckout) {
      if (pendingCheckout.organizationId !== organizationId) {
        setError("Vuelve al negocio que tiene la venta pendiente para reintentarla.");
        return;
      }
      await submitCheckout(pendingCheckout);
      return;
    }
    if (!cashShift || cart.length === 0) return;
    if (paymentMethod === "cash" && (cashTenderedCents === null || cashTenderedCents < totals.total)) {
      setError("El efectivo recibido no cubre el total.");
      return;
    }
    const input: CheckoutInput = {
      items: cart.map((line) => ({ productId: line.product.id, quantity: line.quantity })),
      paymentMethod,
      tenderedCents: paymentMethod === "cash" ? cashTenderedCents! : totals.total,
      idempotencyKey: crypto.randomUUID()
    };
    const pending: PendingCheckout = { organizationId, input };
    if (!savePendingCheckout(session.user.id, pending)) {
      setError("No pudimos guardar una referencia segura para reintentar. La venta no se envió.");
      return;
    }
    setPendingCheckout(pending);
    await submitCheckout(pending);
  }

  async function saveFeedback(item: CustomerFeedback) {
    if (!session || !organizationId) return;
    const draft = feedbackDrafts[String(item.id)];
    if (!draft) return;
    setSaving(true);
    setError("");
    try {
      const { feedback: updated } = await updateFeedback(
        session.access_token,
        organizationId,
        item.id,
        { status: draft.status, staffResponse: draft.response.trim() || null }
      );
      setFeedback((current) => current.map((row) => row.id === updated.id ? updated : row));
      setFeedbackDrafts((current) => ({
        ...current,
        [String(updated.id)]: { status: updated.status, response: updated.staffResponse ?? "" }
      }));
      setMessage("Seguimiento guardado. La respuesta quedó registrada en el sistema.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No pudimos guardar el seguimiento.");
    } finally {
      setSaving(false);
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
          <div><p className="eyebrow">OPERACIÓN DEL NEGOCIO</p><h1>Punto de venta</h1><p className="staff-copy">Cobro, caja e inventario conectados con los datos del negocio.</p></div>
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

        {selectedOrganization && canSell && (
          <section className="cash-shift-card">
            <div className="cash-shift-heading"><div><p className="eyebrow">CAJA</p><h2>{cashShift ? "Turno abierto" : "Abre tu turno para cobrar"}</h2></div><span className={cashShift ? "shift-state is-open" : "shift-state"}>{cashShift ? "En operación" : "Cerrada"}</span></div>
            {shiftLoading ? <div className="staff-loading" role="status">Consultando caja…</div> : cashShift ? (
              <div className="shift-open-layout">
                <div><span className="shift-label">Fondo inicial</span><strong>{money(cashShift.openingCashCents)}</strong><small>Abierto {cashShift.openedAt ? formatDate(cashShift.openedAt) : "ahora"}</small></div>
                <form className="shift-close-form" onSubmit={finishShift}>
                  <label>Conteo final de efectivo (MXN)<input type="number" min="0" step="0.01" inputMode="decimal" required value={countedCash} onChange={(event) => setCountedCash(event.target.value)} /></label>
                  <button className="button button-secondary" disabled={saving}>Cerrar turno</button>
                </form>
              </div>
            ) : (
              <form className="shift-open-form" onSubmit={startShift}>
                <label>Fondo inicial en efectivo (MXN)<input type="number" min="0" step="0.01" inputMode="decimal" required value={openingCash} onChange={(event) => setOpeningCash(event.target.value)} placeholder="0.00" /></label>
                <button className="button button-primary" disabled={saving}>{saving ? "Abriendo…" : "Abrir turno de caja"}</button>
              </form>
            )}
          </section>
        )}

        {selectedOrganization && canSell && (cashShift || pendingCheckout?.organizationId === organizationId) && (
          <section className="checkout-layout">
            <div className="catalog-card">
              <div className="catalog-toolbar">
                <div><h2>Productos para cobrar</h2><p>{products.length} producto(s) activo(s)</p></div>
                <label className="catalog-search"><span>Buscar por nombre, SKU o código</span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar producto" /></label>
              </div>
              {loading ? <div className="staff-loading" role="status">Cargando catálogo…</div> : products.length === 0 ? (
                <div className="catalog-empty"><strong>No hay productos activos</strong><span>Agrega productos en el catálogo de administración.</span></div>
              ) : (
                <div className="product-table-wrap"><table className="product-table">
                  <thead><tr><th>Producto</th><th>SKU</th><th>Precio</th><th>Existencia</th><th><span className="sr-only">Agregar</span></th></tr></thead>
                  <tbody>{products.map((product) => <tr key={product.id}>
                    <td><strong>{product.name}</strong>{product.barcode && <small>{product.barcode}</small>}</td>
                    <td>{product.sku}</td>
                    <td className="price-cell">{money(product.priceCents)}</td>
                    <td>{product.trackInventory ? product.stockQuantity : "—"}</td>
                    <td className="action-cell"><button className="add-product-button" disabled={Boolean(pendingCheckout) || (product.trackInventory && Number(product.stockQuantity) <= (cart.find((line) => line.product.id === product.id)?.quantity ?? 0))} onClick={() => addToCart(product)}>Agregar</button></td>
                  </tr>)}</tbody>
                </table></div>
              )}
            </div>

            <form className="cart-card" onSubmit={finishSale}>
              <div className="cart-heading"><div><p className="eyebrow">VENTA ACTUAL</p><h2>Cuenta</h2></div><span>{pendingCheckout ? pendingCheckout.input.items.length : cart.length} artículo(s)</span></div>
              {pendingCheckout ? (
                <>
                  <div className="cart-empty">
                    <strong>Hay una solicitud de venta pendiente de confirmar.</strong>
                    <span>Forma de pago: {pendingCheckout.input.paymentMethod}. Importe recibido: {money(pendingCheckout.input.tenderedCents)}.</span>
                  </div>
                  <p className="checkout-retry-note">La solicitud y su referencia se guardaron en esta pestaña. Reintenta el mismo registro para obtener el resultado confirmado, incluso después de recargar la página.</p>
                  <button type="button" className="button button-primary checkout-button" disabled={saving}
                    onClick={() => void submitCheckout(pendingCheckout)}>
                    {saving ? "Consultando venta…" : "Reintentar registro de venta"}
                  </button>
                </>
              ) : (
                <>
                  {cart.length === 0 ? <div className="cart-empty">Agrega productos para preparar el cobro.</div> : (
                    <div className="cart-lines">{cart.map((line) => <div className="cart-line" key={line.product.id}>
                      <div><strong>{line.product.name}</strong><small>{money(line.product.priceCents)} c/u</small></div>
                      <div className="cart-line-actions">
                        <button type="button" aria-label={`Restar ${line.product.name}`} onClick={() => changeQuantity(line.product, line.quantity - 1)}>−</button>
                        <span>{line.quantity}</span>
                        <button type="button" aria-label={`Agregar ${line.product.name}`} disabled={line.product.trackInventory && line.quantity >= Number(line.product.stockQuantity)} onClick={() => changeQuantity(line.product, line.quantity + 1)}>+</button>
                      </div>
                      <strong>{money(lineTotals(line.product, line.quantity).total)}</strong>
                    </div>)}</div>
                  )}
                  <div className="cart-totals"><div><span>Subtotal</span><strong>{money(totals.subtotal)}</strong></div><div><span>Impuestos</span><strong>{money(totals.tax)}</strong></div><div className="cart-total"><span>Total</span><strong>{money(totals.total)}</strong></div></div>
                  <label className="payment-label">Forma de pago
                    <select value={paymentMethod} onChange={(event) => setPaymentMethod(event.target.value as "cash" | "card" | "transfer")}>
                      <option value="cash">Efectivo</option>
                      <option value="card">Tarjeta · cobro externo</option>
                      <option value="transfer">Transferencia · confirmada</option>
                    </select>
                  </label>
                  {paymentMethod === "cash" && <label className="payment-label">Efectivo recibido (MXN)
                    <input type="number" min="0" step="0.01" inputMode="decimal" required value={tendered} onChange={(event) => setTendered(event.target.value)} placeholder={money(totals.total)} />
                  </label>}
                  {paymentMethod === "cash" && <div className="change-row"><span>Cambio</span><strong>{money(changeCents)}</strong></div>}
                  <button className="button button-primary checkout-button" disabled={saving || cart.length === 0 || shiftLoading || (paymentMethod === "cash" && (cashTenderedCents === null || cashTenderedCents < totals.total))}>
                    {saving ? "Registrando…" : "Cobrar y registrar venta"}
                  </button>
                  {paymentMethod !== "cash" && <p className="payment-note">El sistema registrará el método de pago. Confirma el cobro con tu terminal o banco; no se procesan pagos electrónicos desde PALOMINA POS.</p>}
                </>
              )}
            </form>
          </section>
        )}

        {canEditProducts && (
          <section className="catalog-management">
            <div className="catalog-management-heading">
              <div><p className="eyebrow">ADMINISTRACIÓN</p><h2>Catálogo de productos</h2></div>
              <button className="button button-primary" onClick={() => { if (showProductForm) cancelProductEdit(); else setShowProductForm(true); }}>{showProductForm ? "Cerrar formulario" : "Agregar producto"} <span>+</span></button>
            </div>
            {showProductForm && (
              <form className="product-form" onSubmit={saveProduct}>
                <div className="product-form-heading"><div><h2>{editingProduct ? "Editar producto" : "Nuevo producto"}</h2><p>El precio se captura en pesos mexicanos. Configura el impuesto que aplique a este producto.</p></div></div>
                <div className="product-fields">
                  <label>SKU<input required maxLength={80} value={sku} onChange={(event) => setSku(event.target.value)} placeholder="EJ-001" /></label>
                  <label>Nombre<input required maxLength={160} value={name} onChange={(event) => setName(event.target.value)} placeholder="Nombre del producto" /></label>
                  <label>Código de barras<input maxLength={80} value={barcode} onChange={(event) => setBarcode(event.target.value)} placeholder="Opcional" /></label>
                  <label>Precio (MXN)<input required type="number" min="0" step="0.01" inputMode="decimal" value={price} onChange={(event) => setPrice(event.target.value)} placeholder="0.00" /></label>
                  <label>Impuesto (%)<input type="number" min="0" max="100" step="0.01" inputMode="decimal" value={taxRate} onChange={(event) => setTaxRate(event.target.value)} /></label>
                  <label>Existencia inicial<input type="number" min="0" step="1" value={stock} onChange={(event) => setStock(event.target.value)} disabled={!trackInventory} /></label>
                  <label className="product-check"><input type="checkbox" checked={priceIncludesTax} onChange={(event) => setPriceIncludesTax(event.target.checked)} /> El precio incluye impuesto</label>
                  <label className="product-check"><input type="checkbox" checked={trackInventory} onChange={(event) => setTrackInventory(event.target.checked)} /> Controlar existencia</label>
                </div>
                <div className="product-form-actions">
                  <span>Revisa el impuesto por producto antes de iniciar ventas reales.</span>
                  <button className="button button-primary" disabled={saving}>{saving ? "Guardando…" : editingProduct ? "Guardar cambios" : "Guardar producto"}</button>
                </div>
              </form>
            )}
            {selectedOrganization && (
              <div className="catalog-card">
                <div className="catalog-toolbar">
                  <div><h2>{selectedOrganization.name}</h2><p>{selectedOrganization.role} · {products.length} producto(s) visible(s)</p></div>
                  <label className="catalog-search"><span>Buscar</span><input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Nombre, SKU o barras" /></label>
                </div>
                {loading ? <div className="staff-loading" role="status">Cargando catálogo…</div> : products.length === 0 ? (
                  <div className="catalog-empty"><strong>No hay productos activos</strong><span>Agrega el primero para preparar el catálogo del negocio.</span></div>
                ) : (
                  <div className="product-table-wrap"><table className="product-table">
                    <thead><tr><th>Producto</th><th>SKU</th><th>Precio</th><th>Existencia</th><th><span className="sr-only">Acciones</span></th></tr></thead>
                    <tbody>{products.map((product) => <tr key={product.id}>
                      <td><strong>{product.name}</strong>{product.barcode && <small>{product.barcode}</small>}</td>
                      <td>{product.sku}</td>
                      <td className="price-cell">{money(product.priceCents)}</td>
                      <td>{product.trackInventory ? product.stockQuantity : "Sin control"}</td>
                      <td className="action-cell"><button className="text-button" disabled={Boolean(pendingCheckout)} onClick={() => editProduct(product)}>Editar</button><button className="text-button" disabled={Boolean(pendingCheckout)} onClick={() => void deactivate(product)}>Desactivar</button></td>
                    </tr>)}</tbody>
                  </table></div>
                )}
              </div>
            )}
          </section>
        )}

        {receipt && <section className="receipt-card" aria-live="polite">
          <div><p className="eyebrow">VENTA REGISTRADA</p><h2>Pago confirmado</h2><p>Referencia {receipt.sale_id}</p></div>
          <div className="receipt-amount"><span>Total</span><strong>{money(receipt.total_cents)}</strong></div>
          {paymentMethod === "cash" && <div className="receipt-amount"><span>Cambio</span><strong>{money(receipt.change_cents)}</strong></div>}
          <button className="button button-secondary no-print" onClick={() => window.print()}>Imprimir comprobante</button>
        </section>}

        {canSell && sales.length > 0 && <section className="sales-history">
          <div className="catalog-management-heading"><div><p className="eyebrow">ACTIVIDAD</p><h2>Ventas recientes</h2></div><span>Últimas {sales.length}</span></div>
          <div className="catalog-card product-table-wrap"><table className="product-table">
            <thead><tr><th>Fecha</th><th>Forma de pago</th><th>Estado</th><th>Total</th></tr></thead>
            <tbody>{sales.map((sale) => <tr key={sale.id}><td>{formatDate(sale.createdAt)}</td><td>{sale.paymentMethod === "cash" ? "Efectivo" : sale.paymentMethod === "card" ? "Tarjeta externa" : "Transferencia"}</td><td>Registrada</td><td className="price-cell">{money(sale.totalCents)}</td></tr>)}</tbody>
          </table></div>
        </section>}

        {selectedOrganization && canEditProducts && (
          <section className="feedback-inbox-section">
            <div className="catalog-management-heading">
              <div><p className="eyebrow">ATENCIÓN AL CLIENTE</p><h2>Opiniones y quejas</h2></div>
              <label className="feedback-filter">Filtrar
                <select value={feedbackFilter} onChange={(event) => setFeedbackFilter(event.target.value as "" | FeedbackStatus)}>
                  <option value="">Todos los estados</option>
                  <option value="new">Nuevos</option>
                  <option value="in_review">En revisión</option>
                  <option value="resolved">Resueltos</option>
                </select>
              </label>
            </div>
            <p className="feedback-inbox-note">Solo personas propietarias, administradoras o gerentes pueden consultar estos mensajes. Guardar una respuesta no envía un correo automático.</p>
            {feedback.length === 0 ? (
              <div className="catalog-card catalog-empty"><strong>No hay mensajes con este filtro</strong><span>Los mensajes nuevos aparecerán aquí cuando los clientes escriban.</span></div>
            ) : <div className="feedback-inbox-list">
              {feedback.map((item) => {
                const draft = feedbackDrafts[String(item.id)] ?? { status: item.status, response: item.staffResponse ?? "" };
                return <article className="feedback-inbox-card" key={item.id}>
                  <header>
                    <div><span className={item.kind === "complaint" ? "feedback-kind is-complaint" : "feedback-kind"}>{item.kind === "complaint" ? "Queja" : "Opinión"}</span>{item.rating !== null && <span className="feedback-rating">★ {item.rating}/5</span>}</div>
                    <time dateTime={item.createdAt}>{formatDate(item.createdAt)}</time>
                  </header>
                  <p className="feedback-message">{item.message}</p>
                  <div className="feedback-customer">
                    <span>{item.customerName || "Cliente anónimo"}</span>
                    {item.contactConsent && item.customerEmail && <a href={`mailto:${item.customerEmail}`}>{item.customerEmail}</a>}
                  </div>
                  <div className="feedback-followup">
                    <label>Estado
                      <select value={draft.status} onChange={(event) => setFeedbackDrafts((current) => ({ ...current, [String(item.id)]: { ...draft, status: event.target.value as FeedbackStatus } }))}>
                        <option value="new">Nuevo</option>
                        <option value="in_review">En revisión</option>
                        <option value="resolved">Resuelto</option>
                      </select>
                    </label>
                    <label>Respuesta interna para seguimiento
                      <textarea maxLength={4000} value={draft.response} onChange={(event) => setFeedbackDrafts((current) => ({ ...current, [String(item.id)]: { ...draft, response: event.target.value } }))} placeholder="Anota la respuesta o el seguimiento acordado…" />
                    </label>
                    <button className="button button-secondary" disabled={saving} onClick={() => void saveFeedback(item)}>Guardar seguimiento</button>
                  </div>
                </article>;
              })}
            </div>}
          </section>
        )}

        {error && <div className="form-error staff-message" role="alert">{error}</div>}
        {message && <div className="staff-success" role="status">{message}</div>}
        <footer className="feedback-footer"><span>PALOMINA POS</span><span>{selectedOrganization?.name ?? "Acceso privado"}</span><a href={selectedOrganization ? `/feedback/${selectedOrganization.slug}` : "/"}>Opiniones y quejas</a></footer>
      </div>
    </main>
  );
}

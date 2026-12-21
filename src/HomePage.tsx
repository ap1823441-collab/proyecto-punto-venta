export function HomePage() {
  return (
    <main className="home-page">
      <div className="home-frame">
        <header className="home-header">
          <a className="brand" href="/" aria-label="PALOMINA POS">
            <span className="brand-mark">P</span>
            <span>PALOMINA <small>POS</small></span>
          </a>
          <span className="build-status"><span className="status-dot" /> Construcción activa</span>
        </header>

        <section className="home-hero">
          <p className="eyebrow">PUNTO DE VENTA PARA COMERCIOS</p>
          <h1>Una operación más clara, desde la caja hasta la atención al cliente.</h1>
          <p className="home-copy">PALOMINA POS se está preparando para Papelería Palomina y otros negocios. Las ventas aparecerán aquí cuando el acceso, la base de datos y el cobro estén conectados y comprobados.</p>
          <div className="home-cards">
            <article><span className="home-card-icon">01</span><h2>Venta e inventario</h2><p>El flujo de caja y existencias se conectará con la API y PostgreSQL.</p><span className="module-state">En implementación</span></article>
            <article><span className="home-card-icon">02</span><h2>Opiniones y quejas</h2><p>Los clientes podrán compartir comentarios o solicitar seguimiento.</p><span className="module-state module-active">Interfaz lista · API pendiente</span></article>
            <article><span className="home-card-icon">03</span><h2>Reportes y administración</h2><p>Ventas, turnos, permisos y reportes se habilitarán después del flujo de caja.</p><span className="module-state">Planificado</span></article>
          </div>
          <p className="home-note"><strong>Estado del servicio:</strong> esta página no registra ventas ni muestra datos de demostración como si fueran reales.</p>
        </section>
        <footer className="home-footer"><span>PALOMINA POS</span><span>México · MXN</span></footer>
      </div>
    </main>
  );
}

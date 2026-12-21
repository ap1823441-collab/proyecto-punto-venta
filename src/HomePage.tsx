export function HomePage() {
  return (
    <main className="home-page">
      <div className="home-frame">
        <header className="home-header">
          <a className="brand" href="/" aria-label="PALOMINA POS">
            <span className="brand-mark">P</span>
            <span>PALOMINA <small>POS</small></span>
          </a>
          <a className="home-login-link" href="/app">Acceso del equipo <span aria-hidden="true">↗</span></a>
        </header>

        <section className="home-hero">
          <p className="eyebrow">PUNTO DE VENTA PARA COMERCIOS</p>
          <h1>Una operación más clara, desde la caja hasta la atención al cliente.</h1>
          <p className="home-copy">PALOMINA POS se prepara para Papelería Palomina y otros negocios. El equipo ya puede iniciar sesión y administrar su catálogo cuando la API y Supabase estén configurados. Las ventas se habilitarán después de cerrar el flujo de caja y validar inventario.</p>
          <a className="home-primary-link" href="/app">Entrar al área del equipo <span aria-hidden="true">→</span></a>
          <div className="home-cards">
            <article><span className="home-card-icon">01</span><h2>Equipo y catálogo</h2><p>Acceso Supabase por negocio, roles de personal y productos.</p><span className="module-state module-active">Primer módulo conectado</span></article>
            <article><span className="home-card-icon">02</span><h2>Opiniones y quejas</h2><p>El cliente puede calificar su experiencia y enviar un mensaje.</p><span className="module-state module-active">Formulario conectado a API</span></article>
            <article><span className="home-card-icon">03</span><h2>Venta, caja y reportes</h2><p>El siguiente tramo añadirá cobro, arqueo y movimientos de inventario.</p><span className="module-state">En implementación</span></article>
          </div>
          <p className="home-note"><strong>Estado del servicio:</strong> la autenticación, el catálogo y los comentarios requieren variables y registros válidos de Supabase/API. Esta página no inventa ventas ni datos de demostración.</p>
        </section>
        <footer className="home-footer"><span>PALOMINA POS</span><span>México · MXN</span><a href="/feedback/papeleria-palomin">Opiniones y quejas</a></footer>
      </div>
    </main>
  );
}

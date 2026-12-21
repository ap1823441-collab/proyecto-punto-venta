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
          <p className="home-copy">PALOMINA POS incluye acceso del equipo, catálogo por negocio, turnos de caja y registro de ventas. La versión necesita conexión con Supabase y una API de staging antes de operar en un negocio.</p>
          <a className="home-primary-link" href="/app">Entrar al área del equipo <span aria-hidden="true">→</span></a>
          <div className="home-cards">
            <article><span className="home-card-icon">01</span><h2>Venta, caja e inventario</h2><p>Catálogo, existencias, turno de caja, cobro registrado y reintentos seguros.</p><span className="module-state module-active">Implementado en propuesta</span></article>
            <article><span className="home-card-icon">02</span><h2>Opiniones y quejas</h2><p>El cliente envía un mensaje y el equipo autorizado puede darle seguimiento.</p><span className="module-state module-active">Formulario e inbox implementados</span></article>
            <article><span className="home-card-icon">03</span><h2>Integraciones y preparación</h2><p>Quedan CFDI, terminales de pago, operación offline, lector físico y reportes financieros.</p><span className="module-state">Siguiente etapa</span></article>
          </div>
          <p className="home-note"><strong>Estado del servicio:</strong> los módulos requieren variables, migraciones y registros válidos de Supabase/API. Los pagos con tarjeta y transferencia se anotan manualmente; PALOMINA no procesa el pago.</p>
        </section>
        <footer className="home-footer"><span>PALOMINA POS</span><span>México · MXN</span><a href="/feedback/papeleria-palomin">Opiniones y quejas</a></footer>
      </div>
    </main>
  );
}

import { useEffect, useState, type FormEvent } from "react";
import { getPublicOrganization, submitFeedback, type FeedbackKind, type Organization } from "./api";

type Props = { slug: string };

export function FeedbackPage({ slug }: Props) {
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [loading, setLoading] = useState(true);
  const [kind, setKind] = useState<FeedbackKind>("opinion");
  const [message, setMessage] = useState("");
  const [rating, setRating] = useState<number | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [contactConsent, setContactConsent] = useState(false);
  const [website, setWebsite] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    let active = true;
    getPublicOrganization(slug)
      .then(({ organization: result }) => {
        if (active) setOrganization(result);
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "No pudimos cargar el formulario.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await submitFeedback(slug, {
        kind,
        message: message.trim(),
        rating,
        customerName: customerName.trim() || null,
        customerEmail: customerEmail.trim() || null,
        contactConsent,
        website
      });
      setSent(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No pudimos enviar el mensaje.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <main className="feedback-page"><div className="feedback-card loading-card" role="status">Cargando el formulario…</div></main>;
  }

  if (!organization) {
    return (
      <main className="feedback-page">
        <section className="feedback-card status-card" role="alert">
          <div className="brand-mark">P</div>
          <p className="eyebrow">PALOMINA POS</p>
          <h1>No encontramos este negocio</h1>
          <p>{error || "Revisa el enlace e inténtalo de nuevo."}</p>
        </section>
      </main>
    );
  }

  if (sent) {
    return (
      <main className="feedback-page">
        <section className="feedback-card success-card" aria-live="polite">
          <div className="success-icon" aria-hidden="true">✓</div>
          <p className="eyebrow">{organization.name}</p>
          <h1>Gracias por escribirnos</h1>
          <p>Recibimos tu {kind === "opinion" ? "opinión" : "queja"}. El equipo de {organization.name} podrá revisarla.</p>
          <button className="button button-secondary" onClick={() => {
            setSent(false);
            setMessage("");
            setRating(null);
          }}>Enviar otro mensaje</button>
        </section>
      </main>
    );
  }

  return (
    <main className="feedback-page">
      <div className="feedback-shell">
        <header className="feedback-topbar">
          <a className="brand" href="/" aria-label="PALOMINA POS inicio">
            <span className="brand-mark">P</span>
            <span>PALOMINA <small>POS</small></span>
          </a>
          <span className="secure-label"><span className="status-dot" /> Canal de atención</span>
        </header>

        <section className="feedback-card">
          <div className="form-heading">
            <div>
              <p className="eyebrow">{organization.name}</p>
              <h1>Queremos escucharte</h1>
              <p className="intro">Cuéntanos cómo fue tu experiencia. Tu mensaje llegará al equipo de este negocio.</p>
            </div>
            <div className="heading-icon" aria-hidden="true">✦</div>
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <fieldset className="kind-fieldset">
              <legend>¿Qué deseas compartir?</legend>
              <div className="kind-options">
                <button type="button" className={kind === "opinion" ? "kind-option selected" : "kind-option"} aria-pressed={kind === "opinion"} onClick={() => setKind("opinion")}>
                  <span className="kind-icon">☺</span>
                  <span><strong>Una opinión</strong><small>Cuéntanos qué salió bien</small></span>
                </button>
                <button type="button" className={kind === "complaint" ? "kind-option selected" : "kind-option"} aria-pressed={kind === "complaint"} onClick={() => setKind("complaint")}>
                  <span className="kind-icon complaint-icon">!</span>
                  <span><strong>Una queja</strong><small>Ayúdanos a resolver algo</small></span>
                </button>
              </div>
            </fieldset>

            <div className="rating-section">
              <div>
                <label className="field-label" id="rating-label">Califica tu experiencia <span>(opcional)</span></label>
                <div className="stars" role="group" aria-labelledby="rating-label">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button key={value} type="button" className={rating !== null && value <= rating ? "star active" : "star"} aria-label={`${value} de 5 estrellas`} aria-pressed={rating === value} onClick={() => setRating(rating === value ? null : value)}>★</button>
                  ))}
                </div>
              </div>
              <span className="rating-hint">{rating ? `${rating} de 5` : "Elige una calificación"}</span>
            </div>

            <label className="field-label" htmlFor="feedback-message">Tu mensaje <span className="required">Obligatorio</span></label>
            <textarea
              id="feedback-message"
              required
              minLength={10}
              maxLength={2000}
              rows={5}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder={kind === "opinion" ? "¿Qué te gustó de tu experiencia?" : "¿Qué ocurrió y cómo podemos ayudarte?"}
            />
            <div className="field-meta"><span>Evita incluir contraseñas o datos bancarios.</span><span>{message.length}/2000</span></div>

            <div className="form-grid">
              <div>
                <label className="field-label" htmlFor="customer-name">Tu nombre <span>(opcional)</span></label>
                <input id="customer-name" type="text" autoComplete="name" maxLength={100} value={customerName} onChange={(event) => setCustomerName(event.target.value)} placeholder="Nombre" />
              </div>
              <div>
                <label className="field-label" htmlFor="customer-email">Correo electrónico <span>(opcional)</span></label>
                <input id="customer-email" type="email" autoComplete="email" maxLength={254} value={customerEmail} onChange={(event) => setCustomerEmail(event.target.value)} placeholder="nombre@correo.com" />
              </div>
            </div>

            {customerEmail.trim() && (
              <label className="consent-row">
                <input type="checkbox" checked={contactConsent} onChange={(event) => setContactConsent(event.target.checked)} />
                <span>Autorizo a {organization.name} a contactarme por correo para dar seguimiento a este mensaje.</span>
              </label>
            )}

            <div className="honeypot" aria-hidden="true">
              <label htmlFor="website">No llenar este campo</label>
              <input id="website" tabIndex={-1} autoComplete="off" value={website} onChange={(event) => setWebsite(event.target.value)} />
            </div>

            {error && <div className="form-error" role="alert">{error}</div>}

            <div className="submit-row">
              <p>Al enviar, tu mensaje se comparte con el equipo de este negocio.</p>
              <button className="button button-primary" type="submit" disabled={submitting || message.trim().length < 10 || Boolean(customerEmail.trim() && !contactConsent)}>
                {submitting ? "Enviando…" : "Enviar mensaje"} <span aria-hidden="true">→</span>
              </button>
            </div>
          </form>
        </section>

        <footer className="feedback-footer">
          <span>Atención directa a clientes</span>
          <span>PALOMINA POS · México</span>
        </footer>
      </div>
    </main>
  );
}

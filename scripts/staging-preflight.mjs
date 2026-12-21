import assert from "node:assert/strict";

const env = process.env;
const required = [
  "VITE_API_BASE_URL",
  "VITE_SUPABASE_URL",
  "VITE_SUPABASE_PUBLISHABLE_KEY",
  "STAGING_PROJECT_REF",
  "PRODUCTION_PROJECT_REF",
  "STAGING_UI_ORIGIN",
  "STAGING_FEEDBACK_SLUG"
];
const missing = required.filter((name) => !env[name]?.trim());
if (missing.length) throw new Error(`Faltan variables de staging: ${missing.join(", ")}`);

const apiUrl = new URL(env.VITE_API_BASE_URL.trim());
const supabaseUrl = new URL(env.VITE_SUPABASE_URL.trim());
const uiOriginUrl = new URL(env.STAGING_UI_ORIGIN.trim());
const projectRef = env.STAGING_PROJECT_REF.trim();
if (!/^[a-z0-9]{20}$/.test(projectRef) ||
    projectRef === env.PRODUCTION_PROJECT_REF.trim() ||
    supabaseUrl.protocol !== "https:" ||
    supabaseUrl.hostname !== `${projectRef}.supabase.co`) {
  throw new Error("VITE_SUPABASE_URL no corresponde al project ref de staging configurado.");
}
if (!["http:", "https:"].includes(apiUrl.protocol) ||
    (apiUrl.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(apiUrl.hostname))) {
  throw new Error("VITE_API_BASE_URL debe usar HTTPS, excepto cuando apunta a localhost.");
}
const uiOrigin = uiOriginUrl.origin;
if (uiOriginUrl.pathname !== "/" || uiOriginUrl.search || uiOriginUrl.hash) {
  throw new Error("STAGING_UI_ORIGIN debe contener solo el origen del cliente.");
}

const apiBase = apiUrl.toString().replace(/\/+$/, "");
const slug = env.STAGING_FEEDBACK_SLUG.trim();
const timeout = () => AbortSignal.timeout(10000);
const healthResponse = await fetch(`${apiBase}/health`, {
  headers: { Origin: uiOrigin },
  signal: timeout(),
  cache: "no-store"
});
assert.equal(healthResponse.status, 200, "La API de staging debe responder /health.");
assert.equal(healthResponse.headers.get("access-control-allow-origin"), uiOrigin,
  "La API debe permitir exactamente el origen configurado para la interfaz.");
const health = await healthResponse.json();
assert.equal(health.status, "ok");

const preflight = await fetch(`${apiBase}/api/v1/staff/organizations`, {
  method: "OPTIONS",
  headers: {
    Origin: uiOrigin,
    "Access-Control-Request-Method": "GET",
    "Access-Control-Request-Headers": "authorization"
  },
  signal: timeout(),
  cache: "no-store"
});
assert.ok(preflight.status === 204 || preflight.status === 200, "El preflight CORS de personal debe pasar.");
assert.equal(preflight.headers.get("access-control-allow-origin"), uiOrigin);
assert.ok(
  (preflight.headers.get("access-control-allow-headers") || "").toLowerCase().includes("authorization"),
  "CORS debe permitir el header Authorization."
);

const organizationResponse = await fetch(
  `${apiBase}/api/v1/public/organizations/${encodeURIComponent(slug)}`,
  { headers: { Origin: uiOrigin }, signal: timeout(), cache: "no-store" }
);
assert.equal(organizationResponse.status, 200,
  "La interfaz debe poder consultar el negocio público por medio de la API.");
assert.equal(organizationResponse.headers.get("access-control-allow-origin"), uiOrigin);
const organizationPayload = await organizationResponse.json();
assert.equal(organizationPayload?.organization?.slug, slug);

console.log("STAGING PASS: base URL, /health, CORS y consulta pública responden desde el origen de la interfaz.");

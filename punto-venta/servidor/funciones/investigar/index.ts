// Función de Supabase para PALOMINA PRICE. Las claves viven en los secretos del proyecto, nunca en la app ni en el repositorio.
import { dolar, foto, google, investigar } from "./nucleo.mjs";
const cab = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Content-Type": "application/json" };
const sale = (estado: number, d: unknown) => new Response(JSON.stringify(d), { status: estado, headers: cab });

Deno.serve(async (r: Request) => {
  if (r.method === "OPTIONS") return new Response("ok", { headers: cab });
  if (r.method !== "POST") return sale(405, { message: "Método no permitido" });
  try {
    const d = await r.json();
    const accion = String(d.accion ?? "ia");
    const NOMBRE: Record<string, string> = { ia: "ANTHROPIC_API_KEY", foto: "ANTHROPIC_API_KEY", google: "SERPAPI_KEY", dolar: "BANXICO_TOKEN" };
    if (accion === "estado") return sale(200, { google: !!Deno.env.get("SERPAPI_KEY"), ia: !!Deno.env.get("ANTHROPIC_API_KEY"), dolar: !!Deno.env.get("BANXICO_TOKEN") });
    if (!Object.hasOwn(NOMBRE, accion)) return sale(400, { message: "Acción desconocida" });
    const clave = Deno.env.get(NOMBRE[accion]), modelo = Deno.env.get("MODELO") ?? undefined;
    if (!clave) return sale(503, { message: `Falta la clave ${NOMBRE[accion]} en tu servidor.` });
    // La base decide, con la sesión de quien pregunta, si tiene permiso y si queda cupo hoy.
    const p = await fetch(Deno.env.get("SUPABASE_URL") + "/rest/v1/rpc/pv_permiso_investigar", {
      method: "POST",
      headers: { apikey: r.headers.get("apikey") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "", Authorization: r.headers.get("Authorization") ?? "", "Content-Type": "application/json" },
      body: JSON.stringify({ p_negocio: d.negocio, p_tope: Number(Deno.env.get("TOPE_DIARIO") ?? 60) }),
    });
    if (!p.ok) return sale(403, { message: (await p.json().catch(() => null))?.message ?? "Sin permiso" });
    return sale(200, accion === "google" ? await google(d, { clave }) : accion === "foto" ? await foto(d, { clave, modelo }) : accion === "dolar" ? await dolar({ clave }) : await investigar(d, { clave, modelo }));
  } catch (e) {
    return sale((e as { estado?: number }).estado ?? 500, { message: (e as { estado?: number }).estado ? (e as Error).message : "No se pudo completar la investigación." });
  }
});

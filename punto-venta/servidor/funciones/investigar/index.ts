// Función de Supabase. La clave vive en los secretos del proyecto, nunca en la app ni en el repositorio.
import { investigar } from "./nucleo.mjs";
const cab = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Content-Type": "application/json" };
const sale = (estado: number, d: unknown) => new Response(JSON.stringify(d), { status: estado, headers: cab });

Deno.serve(async (r: Request) => {
  if (r.method === "OPTIONS") return new Response("ok", { headers: cab });
  if (r.method !== "POST") return sale(405, { message: "Método no permitido" });
  try {
    const d = await r.json();
    const clave = Deno.env.get("ANTHROPIC_API_KEY");
    if (!clave) return sale(503, { message: "Falta configurar la clave de búsqueda en el servidor." });
    // La base decide, con la sesión de quien pregunta, si tiene permiso y si queda cupo hoy.
    const p = await fetch(Deno.env.get("SUPABASE_URL") + "/rest/v1/rpc/pv_permiso_investigar", {
      method: "POST",
      headers: { apikey: r.headers.get("apikey") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "", Authorization: r.headers.get("Authorization") ?? "", "Content-Type": "application/json" },
      body: JSON.stringify({ p_negocio: d.negocio, p_tope: Number(Deno.env.get("TOPE_DIARIO") ?? 30) }),
    });
    if (!p.ok) return sale(403, { message: (await p.json().catch(() => null))?.message ?? "Sin permiso" });
    return sale(200, await investigar(d, { clave, modelo: Deno.env.get("MODELO") ?? undefined }));
  } catch (e) {
    return sale((e as { estado?: number }).estado ?? 500, { message: (e as { estado?: number }).estado ? (e as Error).message : "No se pudo completar la investigación." });
  }
});

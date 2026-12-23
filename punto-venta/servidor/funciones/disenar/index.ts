// Función de Supabase para IA Diseño. La clave vive en los secretos del proyecto, nunca en la app ni en el repositorio.
import { dibujar, planear } from "./nucleo.mjs";
const cab = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Content-Type": "application/json" };
const sale = (estado: number, d: unknown) => new Response(JSON.stringify(d), { status: estado, headers: cab });

Deno.serve(async (r: Request) => {
  if (r.method === "OPTIONS") return new Response("ok", { headers: cab });
  if (r.method !== "POST") return sale(405, { message: "Método no permitido" });
  try {
    const d = await r.json(), clave = Deno.env.get("ANTHROPIC_API_KEY"), modelo = Deno.env.get("MODELO_DISENO") ?? Deno.env.get("MODELO") ?? undefined;
    if (d.accion === "estado") return sale(200, { ia: !!clave });
    if (d.accion !== "planear" && d.accion !== "dibujar") return sale(400, { message: "Acción desconocida" });
    if (!clave) return sale(503, { message: "Falta la clave ANTHROPIC_API_KEY en tu servidor." });
    // La base decide, con la sesión de quien pide, si tiene permiso y si queda cupo hoy.
    const p = await fetch(Deno.env.get("SUPABASE_URL") + "/rest/v1/rpc/pv_permiso_investigar", {
      method: "POST",
      headers: { apikey: r.headers.get("apikey") ?? Deno.env.get("SUPABASE_ANON_KEY") ?? "", Authorization: r.headers.get("Authorization") ?? "", "Content-Type": "application/json" },
      body: JSON.stringify({ p_negocio: d.negocio, p_tope: Number(Deno.env.get("TOPE_DISENO") ?? 100) }),
    });
    if (!p.ok) {
      const m = String((await p.json().catch(() => null))?.message ?? "");
      return sale(403, { message: /Ya usaste/.test(m) ? "Ya usaste la IA permitida por hoy." : /permiso/i.test(m) ? "Tu usuario no tiene permiso para usar la IA." : "Sin acceso." });
    }
    return sale(200, d.accion === "planear" ? await planear(d, { clave, modelo }) : await dibujar(d, { clave, modelo }));
  } catch (e) {
    const x = e as { estado?: number; message: string };
    return sale(x.estado ?? 500, { message: x.estado ? x.message : "La IA no pudo terminar. Intenta otra vez." });
  }
});

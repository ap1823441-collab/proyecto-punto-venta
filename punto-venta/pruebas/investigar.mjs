// La función de investigación contra un buscador simulado: comprueba el filtro contra precios inventados. No usa una clave real.
import { investigar } from "../servidor/funciones/investigar/nucleo.mjs";
let mal = 0, n = 0; const ok = (t, c, x = "") => { n++; if (!c) mal++; console.log(c ? "ok   " : "FALLA", t, c ? "" : JSON.stringify(x)); };
const res = L => ({ type: "web_search_tool_result", content: L.map(url => ({ type: "web_search_result", url, title: "x" })) }), txt = t => ({ type: "text", text: t });
const falso = (...R) => { const P = []; const f = async (u, o) => { P.push(JSON.parse(o.body)); f.cab = o.headers; const x = R.shift(); return { ok: !x.estado, status: x.estado || 200, json: async () => x }; }; f.P = P; return f; };
let f = falso({ content: [res(["https://www.tony.com.mx/cuaderno/p"])], stop_reason: "pause_turn", usage: { server_tool_use: { web_search_requests: 2 } } },
  { content: [res(["https://amazon.com.mx/dp/1"]), txt('Encontré [2] opciones:\n[{"proveedor":"Tony","precio":54.32,"enlace":"https://tony.com.mx/cuaderno/p/"},{"proveedor":"Inventado","precio":10,"enlace":"https://falso.mx/x"},{"proveedor":"Amazon","precio":null,"enlace":"https://amazon.com.mx/dp/1"}]')], stop_reason: "end_turn", usage: { server_tool_use: { web_search_requests: 1 } } });
let r = await investigar({ producto: "Cuaderno Scribe" }, { clave: "k", pedir: f });
ok("solo pasan precios con enlace encontrado", r.cotizaciones.length === 1 && r.cotizaciones[0].enlace === "https://www.tony.com.mx/cuaderno/p", r); ok("informa lo descartado", r.descartadas.map(d => d.motivo).join() === "el enlace no salió en la búsqueda,sin precio"); ok("continúa la búsqueda pausada", f.P.length === 2 && f.P[1].messages.length === 2 && r.busquedas === 3);
ok("pide búsqueda en México con límite", f.P[0].tools[0].max_uses === 6 && f.P[0].tools[0].user_location.country === "MX");
r = await investigar({ producto: "Nada parecido" }, { clave: "k", pedir: falso({ content: [res([]), txt("No hay. []")], stop_reason: "end_turn" }) }); ok("sin resultados devuelve lista vacía", r.cotizaciones.length === 0);
const e = async (d, o) => { try { await investigar(d, o); return ""; } catch (x) { return x.message; } };
ok("sin clave lo dice", (await e({ producto: "abc" }, {})).includes("Falta configurar")); ok("sin producto", (await e({ producto: " " }, { clave: "k" })).includes("nombre"));
ok("clave mala, saturado y buscador caído", (await e({ producto: "abc" }, { clave: "k", pedir: falso({ estado: 401 }) })).includes("no es válida") && (await e({ producto: "abc" }, { clave: "k", pedir: falso({ estado: 429 }) })).includes("ocupado") && (await e({ producto: "abc" }, { clave: "k", pedir: falso({ content: [{ type: "web_search_tool_result", content: { error_code: "unavailable" } }], stop_reason: "end_turn" }) })).includes("No se pudo buscar"));
console.log(`${n - mal} de ${n}`); process.exit(mal ? 1 : 0);

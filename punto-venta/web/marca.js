"use strict";
// Identidad del programa. Todo nombre visible sale de aquí. El nombre del negocio es aparte: lo pone cada dueño en Configuración.
const MARCA={nombre:"PALOMINA",pos:"PALOMINA POS",price:"PALOMINA PRICE",archivo:"palomina",lema:"Cobra rápido. Decide mejor."};
if(typeof document!=="undefined"){document.title=MARCA.pos;document.querySelectorAll("[data-marca]").forEach(e=>e.textContent=MARCA[e.dataset.marca])}
if(typeof module!=="undefined")module.exports=MARCA;

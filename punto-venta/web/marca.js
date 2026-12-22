"use strict";
// Identidad del programa. Todo nombre visible sale de aquí. El nombre del negocio es aparte: lo pone cada dueño en Configuración.
const MARCA={nombre:"COBRIVO",pos:"COBRIVO POS",price:"COBRIVO PRICE",archivo:"cobrivo",lema:"Cobra rápido. Decide mejor."};
if(typeof document!=="undefined"){document.title=MARCA.pos;document.querySelectorAll("[data-marca]").forEach(e=>e.textContent=MARCA[e.dataset.marca])}
if(typeof module!=="undefined")module.exports=MARCA;

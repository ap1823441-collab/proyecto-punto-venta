"use strict";
/* Fachada: reúne los módulos de web/price en un solo objeto para el resto del programa. */
const Precios=typeof require==="function"&&typeof module!=="undefined"?Object.assign({},...["price-normalizer","price-catalog","price-imports","price-comparator","price-history","provider-connectors","price-engine"].map(f=>require("./price/"+f+".js"))):{...PriceNormalizer,...PriceCatalog,...PriceImports,...PriceComparator,...PriceHistory,...ProviderConnectors,...PriceEngine};
if(typeof module!=="undefined")module.exports=Precios;

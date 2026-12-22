// Cada paso con lista tiene que guardar SUS propias etiquetas.
// Si no las guarda, hereda las del paso anterior y el paciente queda escribiendo
// contra una lista que ya no está en pantalla. Pasó dos veces: con las fechas
// ("miercoles 9") y con las fichas ("Janis candia").
// Esta prueba lee el código, no la lógica.   node prueba-etiquetas.js
const fs = require('fs');
const src = fs.readFileSync('./menu.js', 'utf8').split('\n');

// Pasos donde el paciente elige de una lista numerada
const CON_LISTA = ['esp', 'prof', 'dia', 'hora', 'cambiar_dia', 'cambiar_hora',
                   'anular_cual', 'cambiar_cual', 'confirmar_cual', 'quien', 'tipo'];

let mal = 0;
let revisados = 0;
src.forEach((linea, i) => {
  const m = /guardar\((?:ctx\.)?jid,\s*'([a-z_]+)'/.exec(linea);
  if (!m || !CON_LISTA.includes(m[1])) return;
  revisados++;
  // Las etiquetas pueden venir en esta línea o en las siguientes del objeto
  const bloque = src.slice(i, i + 10).join('\n');
  const hasta = bloque.indexOf('});');
  const objeto = hasta >= 0 ? bloque.slice(0, hasta) : bloque;
  if (!/etiquetas:|ETIQUETAS_/.test(objeto)) {
    mal++;
    console.log(`✗ línea ${i + 1}: el paso '${m[1]}' se guarda sin sus etiquetas`);
    console.log('   ' + linea.trim());
  }
});

console.log(`\n${revisados} pasos con lista revisados`);
console.log(mal ? `${mal} sin etiquetas propias` : 'Todos guardan sus propias etiquetas');
process.exit(mal ? 1 : 0);
// Cada frase de servicio tiene que resolver a SU propia opcion, en cada paso.
// Si dos opciones del mismo paso comparten una frase, esto lo caza.
const M = require('./menu.js');
const PASOS = {
  prof: { etiquetas: ['Dr. Isaac Leyton (martes, sábado)', 'Dr. Patricio Yavar (miércoles)',
                      'Dr. Paulo Cerda (miércoles)', 'Dra. Moyra Canales (martes)',
                      'Dra. Tamara Gómez (lunes, viernes)'] },
  esp: { etiquetas: ['Evaluación o consulta general', 'Ortodoncia', 'Endodoncia', 'Prótesis'] },
  dia: { etiquetas: ['martes 9/12', 'miércoles 10/12', 'jueves 11/12'] },
  cambiar_dia: { etiquetas: ['martes 9/12', 'miércoles 10/12'] },
  hora_conmas: { paso: 'hora', etiquetas: ['09:00 Dra. Moyra', '10:30 Dra. Moyra'], hay_mas: true, del_dia: true },
  hora_sinmas: { paso: 'hora', etiquetas: ['09:00 Dra. Moyra', '10:30 Dra. Moyra'], del_dia: true },
  quien: { etiquetas: ['ALEXIS ROMERO', 'MARIA SOTO'] },
  menu: {},
  anular_cual: { etiquetas: ['9/12/2026 a las 10:30 hrs — control', '11/12/2026 a las 9:00 hrs — control'] },
};
let mal = 0, tot = 0;
for (const [clave, datos] of Object.entries(PASOS)) {
  const paso = datos.paso || clave;
  const extras = M.extrasDelPaso(paso, datos);
  const et = M.etiquetasDelPaso(paso, datos);
  for (const x of extras) {
    for (const frase of x.frases) {
      tot++;
      const r = M.opcionPorTexto(frase, et, extras, paso === 'hora' || paso === 'cambiar_hora');
      if (r !== x.n) { mal++; console.log(`✗ [${clave}] "${frase}" → ${r}, debería ser ${x.n}`); }
    }
  }
  // Y ninguna etiqueta de la lista debe caer en una frase de servicio
  et.forEach((e, i) => {
    tot++;
    const r = M.opcionPorTexto(String(e), et, extras, paso === 'hora' || paso === 'cambiar_hora');
    if (r !== null && r !== i + 1) { mal++; console.log(`✗ [${clave}] etiqueta "${e}" → ${r}, debería ser ${i + 1} o null`); }
  });
}
console.log(`\ncoherencia: ${tot - mal}/${tot}`);
process.exit(mal ? 1 : 0);
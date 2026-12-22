// Prueba del emparejador de opciones. No usa internet, ni la base, ni la IA.
//   node prueba-opciones.js
const M = require('./menu.js');

const PROF = [
  'Dr. Isaac Leyton (martes, sábado)',
  'Dr. Patricio Yavar (miércoles, sábado)',
  'Dr. Paulo Cerda (miércoles)',
  'Dra. Moyra Canales (martes, miércoles)',
  'Dra. Tamara Gómez (lunes, viernes, sábado)',
];
const ESP = ['Evaluación o consulta general', 'Ortodoncia', 'Endodoncia', 'Odontopediatría', 'Prótesis'];
const DIAS = ['martes 9/12', 'miércoles 10/12', 'jueves 11/12', 'viernes 12/12', 'sábado 13/12'];
const HORAS = ['09:00 Dra. Moyra Canales', '10:30 Dra. Moyra Canales', '11:00 Dra. Moyra Canales',
               '14:00 Dra. Moyra Canales', '16:30 Dra. Moyra Canales', '17:30 Dra. Moyra Canales'];
const FICHAS = ['ALEXIS ROMERO OLIVARES', 'MARIA ROMERO SOTO', 'JORGE OZORIO LEIVA'];

let ok = 0, mal = 0;
function t(desc, texto, paso, datos, esperado) {
  const et = M.etiquetasDelPaso(paso, datos);
  const ex = M.extrasDelPaso(paso, datos);
  const r = M.opcionPorTexto(texto, et, ex, paso === 'hora' || paso === 'cambiar_hora');
  const bien = r === esperado;
  if (bien) ok++; else { mal++; console.log(`  ✗ ${paso.padEnd(12)} "${texto}" → ${r} (esperaba ${esperado})  [${desc}]`); }
}

const dProf = { etiquetas: PROF };
const dEsp = { etiquetas: ESP };
const dDias = { etiquetas: DIAS };
const dHoras = { etiquetas: HORAS, hay_mas: true, del_dia: true };
const dHorasSinMas = { etiquetas: HORAS };
const dQuien = { etiquetas: FICHAS };

console.log('── lo que falló hoy ──');
t('ordinal con preposicion', 'con la segunda', 'prof', dProf, 2);
t('ordinal con sustantivo', 'la segunda opcion', 'prof', dProf, 2);
t('ordinal pelado', 'la primera', 'prof', dProf, 1);
t('fecha corta', 'miercoles 9', 'dia', { etiquetas: ['miércoles 9/12', 'jueves 10/12'] }, 1);
t('apellido', 'moyra', 'prof', dProf, 4);
t('apellido mal escrito', 'moira', 'prof', dProf, 4);

console.log('── ordinales en todas sus formas ──');
const ord = [
  ['la primera', 1], ['el primero', 1], ['primera', 1], ['la 1ra', 1], ['el 1ero', 1],
  ['la segunda', 2], ['el segundo', 2], ['segundo', 2], ['la 2da', 2], ['el 2do', 2],
  ['con el segundo', 2], ['quiero la segunda', 2], ['dame la segunda porfa', 2],
  ['la segunda doctora', 2], ['el segundo doctor', 2], ['la segunda alternativa', 2],
  ['la tercera', 3], ['el tercero', 3], ['la 3ra', 3], ['el 3ro', 3], ['tercer', 3],
  ['la cuarta', 4], ['la quinta', 5], ['la ultima', 5], ['el ultimo', 5],
  ['la ultima opcion', 5], ['la penultima', 4], ['ok la segunda gracias', 2],
  ['mejor la tercera', 3], ['prefiero la cuarta', 4], ['sea la primera', 1],
];
for (const [txt, esp] of ord) t('ordinal', txt, 'prof', dProf, esp);

console.log('── ordinal fuera de rango o ambiguo: NO debe adivinar ──');
t('sexta con 5 opciones', 'la sexta', 'prof', dProf, null);
t('decima', 'la decima', 'prof', dProf, null);
t('ordinal + otra palabra', 'el segundo martes', 'prof', dProf, null);
t('ordinal + semana', 'la segunda semana', 'dia', dDias, null);
t('dos ordinales', 'la primera o la segunda', 'prof', dProf, null);

console.log('── numeros con relleno ──');
const nums = [
  ['con la 2', 2], ['la 2', 2], ['quiero la 3', 3], ['la opcion 3', 3],
  ['numero 4', 4], ['la 5 porfa', 5], ['el 1', 1], ['ok la 2', 2],
  ['la 2 gracias', 2], ['me sirve la 3', 3], ['dame la 4', 4],
];
for (const [txt, esp] of nums) t('numero', txt, 'prof', dProf, esp);
t('numero fuera de rango', 'la 12', 'prof', dProf, null);
t('numero con palabra extra', 'la 2 de diciembre', 'prof', dProf, null);

console.log('── horas del reloj ──');
// HORAS = 09:00, 10:30, 11:00, 14:00, 16:30, 17:30
t('hora exacta', '10:30', 'hora', dHoras, 2);
t('hora exacta con hrs', '16:30 hrs', 'hora', dHoras, 5);
t('hora exacta 1730', '17:30', 'hora', dHoras, 6);
t('hora con punto', '10.30', 'hora', dHoras, 2);
t('a las 2 es 14:00', 'a las 2', 'hora', dHoras, 4);
t('2 de la tarde', 'las 2 de la tarde', 'hora', dHoras, 4);
t('las dos', 'las dos', 'hora', dHoras, 4);
t('a las tres no existe', 'a las tres', 'hora', dHoras, null);
t('a las 9', 'a las 9', 'hora', dHoras, 1);
t('las 9 de la manana', 'las 9 de la mañana', 'hora', dHoras, 1);
t('9:00', '9:00', 'hora', dHoras, 1);
t('09:00', '09:00', 'hora', dHoras, 1);
t('a las 11', 'a las 11', 'hora', dHoras, 3);
t('11 de la manana', 'a las 11 de la mañana', 'hora', dHoras, 3);
t('4 y media', 'a las 4 y media', 'hora', dHoras, 5);
t('5 y media', 'las 5 y media', 'hora', dHoras, 6);
t('5:30 pm', '5:30 pm', 'hora', dHoras, 6);
t('2 pm', '2 pm', 'hora', dHoras, 4);
t('hora que no esta', 'a las 13', 'hora', dHoras, null);
t('hora fuera de horario', 'a las 23', 'hora', dHoras, null);
t('las 10 es 10:00, no 10:30', 'a las 10', 'hora', { etiquetas: ['10:00 Dra. X', '10:30 Dra. X'] }, 1);
t('misma hora dos doctores', 'a las 10', 'hora', { etiquetas: ['10:00 Dra. X', '10:00 Dr. Y'] }, null);
t('pide 10 y solo hay 10:30', 'a las 10', 'hora', { etiquetas: ['09:00 Dra. X', '10:30 Dra. X'] }, null);
t('10 y media', 'a las 10 y media', 'hora', { etiquetas: ['09:00 Dra. X', '10:30 Dra. X'] }, 2);
console.log('── minutos sin dos puntos ──');
const dAnto = { etiquetas: ['12:15 Dra. Antonia Urbina', '12:30 Dra. Antonia Urbina',
                            '16:00 Dra. Antonia Urbina', '16:15 Dra. Antonia Urbina',
                            '16:30 Dra. Antonia Urbina', '16:45 Dra. Antonia Urbina'],
                hay_mas: true, del_dia: true };
t('a las 12 15', 'a las 12 15', 'hora', dAnto, 1);
t('12 15', '12 15', 'hora', dAnto, 1);
t('12 30', '12 30', 'hora', dAnto, 2);
t('a las 16 45', 'a las 16 45', 'hora', dAnto, 6);
t('1215 pegado', '1215', 'hora', dAnto, 1);
t('1630 pegado', '1630', 'hora', dAnto, 5);
t('a las 12:15 igual', 'a las 12:15', 'hora', dAnto, 1);
t('a las 12 sola es 12:00', 'a las 12', 'hora', dAnto, null);
t('dos numeros de opcion no son hora', '7 8', 'hora', dAnto, null);
t('minutos imposibles', '12 75', 'hora', dAnto, null);
t('cuatro digitos que no es hora', '2002', 'hora', dAnto, null);
t('16 15 de la tarde', '16 15', 'hora', dAnto, 4);

t('ordinal en horas', 'la primera', 'hora', dHoras, 1);
t('ordinal ultima en horas', 'la ultima', 'hora', dHoras, 6);
t('la 2 sigue siendo opcion', 'la 2', 'hora', dHoras, 2);
t('con la 4', 'con la 4', 'hora', dHoras, 4);
t('etiqueta larga con fecha', 'miercoles 10/12, 14:00 hrs — Dra. Moyra Canales',
  'hora', { etiquetas: ['martes 9/12, 09:00 hrs — Dra. Moyra', 'miércoles 10/12, 14:00 hrs — Dra. Moyra'] }, 2);
t('hora en etiqueta con fecha', '14:00',
  'hora', { etiquetas: ['martes 9/12, 09:00 hrs — Dra. Moyra', 'miércoles 10/12, 14:00 hrs — Dra. Moyra'] }, 2);

console.log('── en pasos que NO son de hora, un numero no es una hora ──');
t('numero en dias', 'la 2', 'dia', dDias, 2);
t('fecha en dias', '10/12', 'dia', dDias, 2);
t('emoji al final', 'la segunda 👍', 'prof', dProf, 2);
t('mayusculas y punto', 'La Segunda.', 'prof', dProf, 2);
t('con tilde', 'la ultimá', 'prof', dProf, 5);

console.log('── opciones de servicio que no van numeradas ──');
t('cualquiera', 'cualquiera', 'prof', dProf, 9);
t('el que sea', 'el que sea', 'prof', dProf, 9);
t('no importa quien', 'no importa quien', 'prof', dProf, 9);
t('lo antes posible', 'lo antes posible', 'prof', dProf, 9);
t('el primero que tenga', 'con el primero que tenga hora', 'prof', dProf, 9);
t('mas fechas', 'ver mas fechas', 'dia', dDias, 8);
t('otras fechas', 'otras fechas', 'dia', dDias, 8);
t('ninguna de esas fechas', 'ninguna de esas fechas', 'dia', dDias, 8);
t('mas horas', 'ver mas horas', 'hora', dHoras, 7);
t('otro dia desde horas', 'elegir otro dia', 'hora', dHoras, 8);
t('mas horas sin paginas', 'ver mas horas', 'hora', dHorasSinMas, null);
t('volver', 'volver al menu', 'prof', dProf, 0);
t('menu', 'menu', 'dia', dDias, 0);
t('atras', 'atras', 'prof', dProf, 0);
t('ninguno en quien', 'ninguno', 'quien', dQuien, 9);
t('otra persona', 'soy otra persona', 'quien', dQuien, 9);

console.log('── especialidades ──');
t('ortodoncia', 'ortodoncia', 'esp', dEsp, 2);
t('ortodoncia mal escrita', 'ortodonsia', 'esp', dEsp, 2);
t('endodoncia', 'endodoncia', 'esp', dEsp, 3);
t('general', 'general', 'esp', dEsp, 1);
t('evaluacion', 'evaluacion', 'esp', dEsp, 1);
t('ninos', 'odontopediatria', 'esp', dEsp, 4);
t('protesis', 'protesis', 'esp', dEsp, 5);
t('una letra no manda', 'o', 'esp', dEsp, null);

console.log('── nombres de fichas ──');
t('nombre propio', 'alexis', 'quien', dQuien, 1);
t('apellido compartido', 'romero', 'quien', dQuien, null);
t('nombre completo', 'maria romero soto', 'quien', dQuien, 2);
t('jorge', 'jorge', 'quien', dQuien, 3);

console.log('── dias ──');
t('dia por nombre', 'jueves', 'dia', dDias, 3);
t('dia con fecha', 'viernes 12', 'dia', dDias, 4);
t('fecha sola', '13/12', 'dia', dDias, 5);
t('sabado', 'el sabado', 'dia', dDias, 5);
t('dia que no esta', 'lunes', 'dia', dDias, null);

console.log('── cosas que NO son elegir de la lista ──');
t('frase larga', 'hola necesito una hora con la doctora barbara', 'prof', dProf, null);
t('quiero una hora', 'quiero una hora', 'prof', dProf, null);
t('pregunta de precio', 'cuanto sale un tratamiento de conducto', 'prof', dProf, null);
t('duda', 'no se, cual me recomienda', 'prof', dProf, null);
t('mensaje vacio', '   ', 'prof', dProf, null);
t('mensaje larguisimo', 'x'.repeat(100), 'prof', dProf, null);
t('negativo', '-1', 'prof', dProf, null);
t('negativo con texto', 'opción -1 por favor', 'prof', dProf, null);
t('negativo entre paréntesis', '(−2)', 'esp', dEsp, null);
t('negativo con espacio', '- 1', 'hora', dHoras, null);
t('positivo sigue eligiendo', '1', 'prof', dProf, 1);
t('negativo entre corchetes', '[-1]', 'prof', dProf, null); t('negativo pegado', 'opción-1', 'prof', dProf, null);

console.log(`\n${ok} bien · ${mal} mal`);
process.exit(mal ? 1 : 0);
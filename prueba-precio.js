// Que reconozca preguntas por plata, y que NO confunda "cuanto demora".
const { pidePrecio } = require('./menu.js');

const SI = [
  'A cuánto tienen la limpieza dental',
  'Quisiera saber el valor de podologia',
  'cuanto cuesta una limpieza',
  'cuanto sale un implante',
  'cuanto vale la consulta',
  'que precio tiene la ortodoncia',
  'precios de los frenillos',
  'cuanto cobran por una extraccion',
  'me puede dar un presupuesto',
  'cual es el costo de la endodoncia',
  'a cuanto sale',
  'cuanto seria por las 2 muelas',
  'tienen algo mas barato',
  'es caro ponerse frenillos',
  'cuanto me saldria todo',
  'VALORES por favor',
  'cuánto cuestan los brackets?',
  'q precio tiene',
  'cuanto valen las protesis',
  'cual es la tarifa',
];

const NO = [
  '1', '2', '0',
  'cuanto demora la atencion',
  'cuanto dura la hora',
  'cuanto se demoran en contestar',
  'cuantos doctores tienen',
  'cuanto tiempo de espera hay',
  'hola',
  'quiero agendar una hora',
  'necesito hora con el doctor morgado',
  'tengo dolor de muelas',
  'a que hora atienden',
  'donde quedan ubicados',
  'atienden los sabados',
  'quiero anular mi hora',
  'cuanto falta para mi hora',
  'Ya te puse 1',
  'mi hija tiene una carie',
  'atienden fonasa',
];

let mal = 0;
for (const f of SI) if (!pidePrecio(f)) { console.log('NO la detecto (deberia):', JSON.stringify(f)); mal++; }
for (const f of NO) if (pidePrecio(f))  { console.log('FALSO POSITIVO:        ', JSON.stringify(f)); mal++; }
console.log(`\n${SI.length} de precio · ${NO.length} que no lo son · ${mal} mal`);
if (mal) process.exit(1);
console.log('Distingue todas');
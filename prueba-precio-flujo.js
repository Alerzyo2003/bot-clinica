// La conversación real que fallaba: preguntan el valor y el bot los derivaba
// sin responder nada. Ahora explica la política y sigue agendando.
const { conversa } = require('./base-falsa.js');

let mal = 0;
async function caso(nombre, mensajes, debeDecir, noDebeDecir = [], op = {}) {
  const r = await conversa(mensajes, op);
  const todo = r.dicho.join('\n');
  const faltan = debeDecir.filter((x) => !todo.includes(x));
  const sobran = noDebeDecir.filter((x) => todo.includes(x));
  if (faltan.length || sobran.length) {
    mal++;
    console.log(`\n✗ ${nombre}`);
    faltan.forEach((x) => console.log(`   falta: "${x}"`));
    sobran.forEach((x) => console.log(`   no debería decir: "${x}"`));
    console.log(r.dicho.map((l) => '     ' + l.replace(/\n/g, '\n     ')).join('\n'));
  } else console.log(`✓ ${nombre}`);
  return r;
}

(async () => {
  await caso('Ricardo: "A cuánto tienen la limpieza dental"',
    ['hola', 'A cuánto tienen la limpieza dental'],
    ['no tiene costo', 'presupuesto', '¿Para qué necesita la hora?'],
    ['Déjeme ver eso con el equipo']);

  await caso('Bárbara: "Quisiera saber el valor de podologia"',
    ['hola', 'Quisiera saber el valor de podologia'],
    ['no tiene costo', '¿Para qué necesita la hora?'],
    ['Déjeme ver eso con el equipo']);

  const r = await caso('si insiste, lo ve una persona',
    ['hola', 'cuanto cuesta una limpieza', 'ya pero cuanto sale igual'],
    ['no tiene costo']);
  // base-falsa guarda los eventos como texto "tipo|detalle"
  const ev = (r.eventos || []).map(String);
  if (!ev.some((e) => e.startsWith('pregunta_precio'))) { console.log('   falta el evento pregunta_precio'); console.log('   hay:', JSON.stringify(ev)); mal++; }
  if (!ev.some((e) => e.startsWith('derivacion'))) { console.log('   al insistir debería derivar'); mal++; }

  await caso('a mitad de camino no le borra el paso',
    ['hola', '1', 'y cuanto cuesta?'],
    ['no tiene costo', '¿Seguimos con su hora?']);

  await caso('"cuanto demora" NO es precio',
    ['hola', 'cuanto demora la atencion'],
    [], ['no tiene costo']);

  console.log(mal ? `\n${mal} mal` : '\nTodas bien');
  process.exit(mal ? 1 : 0);
})();
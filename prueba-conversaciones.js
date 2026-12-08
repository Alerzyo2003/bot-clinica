// Conversaciones completas, de punta a punta, con una base falsa.
// Ojo: el texto con que el bot cierra una derivación depende de la hora
// ("le respondemos mañana" si está cerrado), así que las pruebas no lo afirman:
// revisan el evento que queda anotado, que es igual a cualquier hora.
// No usa internet, ni la base real, ni la IA.   node prueba-conversaciones.js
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
  } else {
    console.log(`✓ ${nombre}`);
  }
  return r;
}

(async () => {
  // El primer mensaje siempre devuelve el menú de bienvenida.
  const H = 'hola';

  await caso('el bug de hoy: "con la segunda"',
    [H, '1', 'general', 'con la segunda'],
    ['¿Con quién?', '¿Qué día le acomoda con Dr. Patricio Yavar?'],
    ['Perdón, no entendí']);

  await caso('"la segunda opcion"',
    [H, '1', 'general', 'la segunda opcion'],
    ['¿Qué día le acomoda con Dr. Patricio Yavar?'],
    ['Perdón, no entendí']);

  await caso('ordinal, dia escrito y hora del reloj',
    [H, '1', 'ortodoncia', 'la cuarta', 'el miercoles', 'a las 2'],
    ['Dra. Moyra Canales', 'quedó tomada'],
    ['Perdón, no entendí']);

  await caso('"cualquiera" en vez de apretar 9',
    [H, '1', 'ortodoncia', 'cualquiera'],
    ['¿Qué día le acomoda?'],
    ['Perdón, no entendí']);

  await caso('pide una hora que no esta en la lista',
    [H, '1', 'ortodoncia', 'la primera', 'martes 8', 'a las 13'],
    ['A esa hora no me queda cupo'],
    ['Perdón, no entendí']);

  await caso('"otras fechas" escrito',
    [H, '1', 'ortodoncia', 'la primera', 'otras fechas'],
    ['siguientes fechas'],
    ['Perdón, no entendí']);

  await caso('volver al menu escrito',
    [H, '1', 'ortodoncia', 'volver al menu'],
    ['Responda con el número de lo que necesita'],
    ['Perdón, no entendí']);

  await caso('"9" en el paso de horas son las 9:00',
    [H, '1', 'ortodoncia', 'la primera', 'martes 8', '9'],
    ['quedó tomada'],
    ['Esa hora no está en la lista']);

  await caso('10 y media',
    [H, '1', 'ortodoncia', 'la primera', 'martes 8', 'a las 10 y media'],
    ['quedó tomada'],
    ['Perdón, no entendí']);

  await caso('"el ultimo" en las horas',
    [H, '1', 'ortodoncia', 'la primera', 'martes 8', 'la ultima'],
    ['quedó tomada'],
    ['Perdón, no entendí']);

  await caso('se despide sin agendar',
    [H, 'gracias'],
    [], ['Perdón, no entendí']);

  const r = await caso('dos mensajes que no se entienden terminan en recepción',
    [H, '1', 'xyzabc qwerty', 'mmm nose plop'],
    ['Perdón, no entendí'], []);
  if (!r.eventos.some((e) => e.startsWith('no_entendio'))) {
    mal++; console.log('✗ no quedó anotado el "no entendió"');
  }
  if (!r.eventos.some((e) => e.startsWith('derivacion'))) {
    mal++; console.log('✗ no quedó anotada la derivación');
  }

  // ── el paso de datos, que es lo que falló hoy ──
  const nuevo = { pacienteNuevo: true };
  const PASOS = [H, '1', 'general', 'con la segunda', 'la 3ra', 'la tercera'];

  let r2 = await caso('datos completos en un mensaje',
    [...PASOS, 'alexis romero 207910856 30 de enero de 2002 y ale.romeroo@duocuc.cl'],
    ['quedó tomada'], ['Me falta'], nuevo);
  if (!/rut=20791085-6 nac=2002-01-30 mail=ale.romeroo@duocuc.cl/.test(r2.agendadas.join())) {
    mal++; console.log('✗ los datos no llegaron bien a la base: ' + r2.agendadas.join());
  }

  r2 = await caso('datos en dos mensajes: tiene que juntarlos',
    [...PASOS, 'alexis romero 207910856 y ale.romeroo@duocuc.cl', 'el 30 de enero de 2002'],
    ['Me falta su fecha de nacimiento', 'quedó tomada'],
    ['Me falta su RUT'], nuevo);
  if (!/rut=20791085-6 nac=2002-01-30 mail=ale.romeroo@duocuc.cl/.test(r2.agendadas.join())) {
    mal++; console.log('✗ no juntó los datos: ' + r2.agendadas.join());
  }

  await caso('datos en cuatro mensajes, uno por dato',
    [...PASOS, 'alexis romero', '207910856', '30/01/2002', 'ale.romeroo@duocuc.cl'],
    ['quedó tomada'], [], nuevo);

  await caso('corrige el RUT cuando no calza',
    [...PASOS, 'alexis romero 207910857 30/01/2002 a@b.cl', '207910856'],
    ['El RUT no me calza', 'quedó tomada'], [], { pacienteNuevo: true, rutInvalido: true });

  await caso('una palabra suelta no le bloquea el nombre para siempre',
    [...PASOS, 'no tengo correo', 'alexis romero 207910856 30/01/2002 ale@duocuc.cl'],
    ['quedó tomada'], [], { pacienteNuevo: true });

  r2 = await caso('se queda pegado tres veces y pasa a recepción',
    [...PASOS, 'no entiendo', 'que', 'como asi'],
    ['Me falta su nombre y apellido'], [], nuevo);
  if (!r2.eventos.some((e) => e.startsWith('derivacion'))) {
    mal++; console.log('✗ no derivó después de tres intentos: ' + r2.eventos.join(' · '));
  }

  // ── primera vez o control ──
  const viejo = { conHistorial: true };

  await caso('paciente nuevo: no se le pregunta por control',
    [H, '1', 'ortodoncia', 'la primera', 'martes 8', 'la primera'],
    ['quedó tomada'], ['control de mi tratamiento']);

  let r3 = await caso('paciente con historial: se le pregunta',
    [H, '1', 'ortodoncia', 'la primera'],
    ['control de un tratamiento'], [], viejo);

  r3 = await caso('dice que es para revisarse: evaluación',
    [H, '1', 'ortodoncia', 'la primera', '1', 'martes 8', 'la primera'],
    ['quedó tomada'], [], viejo);
  if (!/15min motivo="Evaluación Ortodoncia"/.test(r3.agendadas.join())) {
    mal++; console.log('✗ evaluación mal: ' + r3.agendadas.join());
  }

  r3 = await caso('dice que es control de ortodoncia: 20 min y motivo control',
    [H, '1', 'ortodoncia', 'la primera', '2', 'martes 8', 'la primera'],
    ['quedó tomada'], [], viejo);
  if (!/20min motivo="Control Ortodoncia"/.test(r3.agendadas.join())) {
    mal++; console.log('✗ control de ortodoncia mal: ' + r3.agendadas.join());
  }

  r3 = await caso('control escrito con palabras',
    [H, '1', 'ortodoncia', 'la primera', 'es un control', 'martes 8', 'la primera'],
    ['quedó tomada'], ['Perdón, no entendí'], viejo);
  if (!/motivo="Control Ortodoncia"/.test(r3.agendadas.join())) {
    mal++; console.log('✗ "es un control" no se entendió: ' + r3.agendadas.join());
  }

  r3 = await caso('control de brackets escrito',
    [H, '1', 'ortodoncia', 'la primera', 'control de brackets', 'martes 8', 'la primera'],
    ['quedó tomada'], ['Perdón, no entendí'], viejo);
  if (!/motivo="Control Ortodoncia"/.test(r3.agendadas.join())) {
    mal++; console.log('✗ "control de brackets" no se entendió: ' + r3.agendadas.join());
  }

  r3 = await caso('"primera vez" escrito',
    [H, '1', 'ortodoncia', 'la primera', 'primera vez', 'martes 8', 'la primera'],
    ['quedó tomada'], ['Perdón, no entendí'], viejo);
  if (!/15min/.test(r3.agendadas.join())) {
    mal++; console.log('✗ "primera vez" mal: ' + r3.agendadas.join());
  }

  r3 = await caso('control en general, sin especialidad de ortodoncia',
    [H, '1', 'general', 'la primera', '2', 'martes 8', 'la primera'],
    ['quedó tomada'], [], viejo);
  if (!/45min motivo="Control general"/.test(r3.agendadas.join())) {
    mal++; console.log('✗ control general mal: ' + r3.agendadas.join());
  }

  await caso('en el paso de control puede volver al menú',
    [H, '1', 'ortodoncia', 'la primera', 'volver al menu'],
    ['Responda con el número de lo que necesita'], ['Perdón, no entendí'], viejo);

  await caso('apellido que no sale en la lista',
    [H, '1', 'ortodoncia', 'con huenchual'],
    ['¿Qué día le acomoda con Dra. Tamara Gómez?'], ['Perdón, no entendí']);

  await caso('apellido que apunta a dos: no adivina',
    [H, '1', 'ortodoncia', 'con lopez'],
    ['Perdón, no entendí'], []);

  // ── pasar páginas de fechas y volver atrás ──
  const larga = { agendaLarga: true };

  let r4 = await conversa([H, '1', 'ortodoncia', 'la primera', '8', '8', '8'], larga);
  const ofrecidas = r4.dicho.join('\n').match(/\d{1,2}\/\d{1,2}/g) || [];
  if (!ofrecidas.length) { mal++; console.log('✗ no ofreció ninguna fecha'); }
  else console.log(`✓ pasando páginas: ${ofrecidas.length} fechas ofrecidas`);

  // Ninguna fecha ofrecida puede estar a más de 119 días
  r4 = await conversa([H, '1', 'ortodoncia', 'la primera',
                       '8','8','8','8','8','8','8','8','8','8','8','8','8','8','8',
                       '8','8','8','8','8','8','8','8','8','8','8','8','8','8','8'], larga);
  const texto = r4.dicho.join('\n');
  const tope = new Date(); tope.setUTCHours(12,0,0,0);
  const limite = new Date(tope.getTime() + 119 * 86400000);
  const fechasGuardadas = [...r4.flujos.values()]
    .flatMap((f) => (f.datos?.dias || []).map((d) => d.fecha));
  const pasadas = fechasGuardadas.filter((f) => new Date(f + 'T12:00:00Z') > limite);
  if (pasadas.length) {
    mal++; console.log('✗ ofreció fechas más allá de 4 meses: ' + pasadas.slice(0, 3).join(', '));
  } else {
    console.log('✓ nunca ofrece más allá de cuatro meses');
  }
  if (!/Hasta ahí llega la agenda/.test(texto)) {
    mal++; console.log('✗ no avisó al llegar al tope de la agenda');
  } else {
    console.log('✓ avisa cuando llega al tope');
  }

  // Volver atrás desde las horas devuelve a la MISMA página
  r4 = await conversa([H, '1', 'ortodoncia', 'la primera', '8', '8'], larga);
  const antesDeEntrar = (r4.dicho.at(-1).match(/\d{1,2}\/\d{1,2}/g) || []).join(' ');
  const r5 = await conversa([H, '1', 'ortodoncia', 'la primera', '8', '8', '1', '8'], larga);
  const alVolver = (r5.dicho.at(-1).match(/\d{1,2}\/\d{1,2}/g) || []).join(' ');
  if (antesDeEntrar && antesDeEntrar === alVolver) {
    console.log('✓ volver atrás devuelve a la misma página de fechas');
  } else {
    mal++;
    console.log('✗ volver atrás perdió la página');
    console.log('   estaba en: ' + antesDeEntrar);
    console.log('   volvió a:  ' + alVolver);
  }

  console.log(mal ? `\n${mal} casos mal` : '\nTodas las conversaciones bien');
  process.exit(mal ? 1 : 0);
})();
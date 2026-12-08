// Prueba del clasificador SIN llamar a la API: simula lo que devolveria el
// modelo y comprueba que menu.js salta al paso correcto y valida contra la base.
const { crearMenu } = require('./menu');

const CATALOGO = [
  { especialidad: 'Ortodoncia', profesional_user_id: 'p-barbara', nombre_mostrar: 'Dra. Bárbara Leal', dias: 'miércoles' },
  { especialidad: 'Ortodoncia', profesional_user_id: 'p-victor', nombre_mostrar: 'Dr. Víctor Morgado', dias: 'viernes' },
  { especialidad: 'General', profesional_user_id: 'p-tamara', nombre_mostrar: 'Dra. Tamara Gómez', dias: 'lunes, viernes, sábado' },
];

let VARIAS_FICHAS = false;
const a_fecha = (a) => a.p_fecha;
const flujos = new Map();
const supabase = {
  rpc: async (fn, args) => {
    if (fn === 'bot_menu_todos') return { data: CATALOGO, error: null };
    if (fn === 'bot_flujo_leer') return { data: flujos.get(args.p_phone) || null, error: null };
    if (fn === 'bot_flujo_guardar') { flujos.set(args.p_phone, { paso: args.p_paso, datos: args.p_datos, intentos: args.p_intentos }); return { data: true, error: null }; }
    if (fn === 'bot_flujo_borrar') { flujos.delete(args.p_phone); return { data: true, error: null }; }
    if (fn === 'bot_menu_especialidades') return { data: [{ especialidad: 'General' }, { especialidad: 'Ortodoncia' }], error: null };
    if (fn === 'bot_menu_profesionales') return { data: CATALOGO.filter((c) => c.especialidad === args.p_especialidad), error: null };
    if (fn === 'bot_dias_disponibles') return { data: [
      { fecha:'2026-12-09', dia:'miércoles', cupos:12, primera:'09:00:00', ultima:'13:00:00' },
      { fecha:'2026-12-16', dia:'miércoles', cupos:14, primera:'09:00:00', ultima:'13:00:00' },
    ], error: null };
    if (fn === 'bot_horas_del_dia') return { data: [
      { fecha:a_fecha(args), dia:'miércoles', hora:'09:00', profesional_user_id:'p-barbara', profesional:'Dra. Bárbara Leal' },
      { fecha:a_fecha(args), dia:'miércoles', hora:'09:30', profesional_user_id:'p-barbara', profesional:'Dra. Bárbara Leal' },
    ], error: null };
    if (fn === 'bot_horas_de_profesional') return { data: [{ fecha: '2026-12-09', dia: 'miércoles', hora: '10:00', profesional_user_id: args.p_profesional_user_id, profesional: 'X' }], error: null };
    if (fn === 'bot_proximas_horas') return { data: [{ fecha: '2026-12-08', dia: 'martes', hora: '09:00', profesional_user_id: 'p-tamara', profesional: 'Dra. Tamara Gómez' }], error: null };
    if (fn === 'bot_fichas_del_numero') return { data: [
      { nombre_corto: 'Alexis Romero', rut: '20791085-6' },
      { nombre_corto: 'Ana Soto', rut: '12345678-5' },
      { nombre_corto: 'JORGE OZORIO', rut: '9493443-1' },
    ], error: null };
    if (fn === 'bot_resolver_paciente') {
      if (VARIAS_FICHAS && !args.p_rut) return { data: { ok: false, pedir_rut: true }, error: null };
      return { data: { ok: true, nombre: 'Alexis Romero', paciente_id: 'pac-1' }, error: null };
    }
    if (fn === 'bot_mis_citas') return { data: { citas: [{ cita_id: 'c1', inicio: '2026-12-10 10:00', motivo: 'Ortodoncia' }] }, error: null };
    return { data: null, error: null };
  },
  from: () => ({ insert: async () => ({}) , upsert: async () => ({}) }),
};

let salidas = [];
const enviar = async (_s, _j, t) => { salidas.push(t); };
const avisos = [];

function hacerMenu(respuestaDelModelo) {
  return crearMenu({
    supabase, enviar,
    avisarRecepcion: async (_s, t) => { avisos.push('[ACCION] ' + t); },
    avisarAuditoria: async (_s, t) => { avisos.push('[REGISTRO] ' + t); },
    pausarBot: async () => {},
    clasificar: async () => respuestaDelModelo,
    cfg: { pausaHumanoMin: 45, telefonoUrgencias: '+56 9 6646 7641' },
  });
}

const CASOS = [
  ['necesito hora con la dra barbara para ortodoncia',
   { intencion: 'agendar', especialidad: 'Ortodoncia', profesional: 'Dra. Bárbara Leal', confianza: 'alta' },
   'salta a las horas de Bárbara'],
  ['quiero una hora para frenillos',
   { intencion: 'agendar', especialidad: 'Ortodoncia', profesional: null, confianza: 'alta' },
   'salta a los ortodoncistas'],
  ['quiero anular mi hora',
   { intencion: 'anular', especialidad: null, profesional: null, confianza: 'alta' },
   'salta a sus citas'],
  ['necesito cambiar mi hora del jueves',
   { intencion: 'cambiar', especialidad: null, profesional: null, confianza: 'alta' },
   'salta a cambiar'],
  ['necesito saber cuando es mi hora',
   { intencion: 'consultar', especialidad: null, profesional: null, confianza: 'alta' },
   'responde cuando es su hora, sin derivar'],
  ['cuanto cuesta una limpieza',
   { intencion: 'recepcion', especialidad: null, profesional: null, confianza: 'alta' },
   'deriva al tiro y avisa a recepción'],
  ['hola cual es su horario, y tienen fonasa?',
   { intencion: 'recepcion', especialidad: null, profesional: null, confianza: 'alta' },
   'deriva al tiro: nadie quedaba avisado antes'],
  ['hora con el dr inventado que no existe',
   { intencion: 'agendar', especialidad: null, profesional: 'Dr. Inventado', confianza: 'alta' },
   'ignora el nombre falso, muestra especialidades'],
  ['se me parti un diente y me esta doliendo mucho',
   { intencion: 'urgencia', especialidad: null, profesional: null, confianza: 'alta' },
   'urgencia: avisa a recepcion y ofrece hora'],
  ['algo raro que no se entiende',
   { intencion: 'agendar', especialidad: 'Ortodoncia', profesional: null, confianza: 'baja' },
   'confianza baja: NO lo toma'],
];

(async () => {
  for (const [texto, resp, esperado] of CASOS) {
    flujos.clear(); salidas = [];
    const menu = hacerMenu(resp);
    const atendido = await menu.manejar(null, { jid: 'x@lid', telefono: '56937540800' }, texto);
    console.log('─'.repeat(70));
    console.log(`👤 "${texto}"`);
    console.log(`   esperado: ${esperado}`);
    console.log(`   atendido por el menú: ${atendido}`);
    console.log(`🤖 ${(salidas[0] || '(nada)').split('\n')[0]}`);
    if (salidas.length > 1) console.log(`   (+${salidas.length - 1} mensaje(s) más)`);
  }
  console.log('─'.repeat(70));
  console.log('Avisos generados:');
  avisos.forEach((a) => console.log('   ' + a.replace(/\n/g, ' | ')));
})();

// ── Pruebas de texto libre DENTRO de un flujo abierto ───────────────────────
(async () => {
  await new Promise((r) => setTimeout(r, 300));
  console.log('\n' + '═'.repeat(70));
  console.log('Texto libre estando dentro de un flujo');
  console.log('═'.repeat(70));

  const DENTRO = [
    ['cambiar_cual', 'solo queria saber mi hora gracias',
     { intencion: 'consultar', especialidad: null, profesional: null, confianza: 'alta' },
     'debe SALIR del flujo y decirle su hora'],
    ['cambiar_cual', 'la del jueves',
     { intencion: 'cambiar', especialidad: null, profesional: null, confianza: 'alta' },
     'pide lo mismo: NO debe reiniciar, insiste con las opciones'],
    ['hora', 'mejor con otro doctor',
     { intencion: 'agendar', especialidad: null, profesional: null, confianza: 'alta' },
     'pide lo mismo: NO debe reiniciar'],
    ['esp', 'me duele mucho, es urgente',
     { intencion: 'urgencia', especialidad: null, profesional: null, confianza: 'alta' },
     'urgencia manda: debe salir del flujo'],
  ];

  for (const [paso, texto, resp, esperado] of DENTRO) {
    flujos.clear(); salidas = [];
    flujos.set('x@lid', { paso, datos: { citas: [{ cita_id: 'c1', inicio: '2026-12-10 10:00', motivo: 'Orto' }], especialidad: 'General', horas: [] }, intentos: 0 });
    const menu = hacerMenu(resp);
    await menu.manejar(null, { jid: 'x@lid', telefono: '56937540800' }, texto);
    console.log('─'.repeat(70));
    console.log(`   (dentro de "${paso}")  👤 "${texto}"`);
    console.log(`   esperado: ${esperado}`);
    console.log(`🤖 ${(salidas[0] || '(nada)').split('\n')[0]}`);
  }
})();

// ── El camino completo: varias fichas + consultar ───────────────────────────
(async () => {
  await new Promise((r) => setTimeout(r, 600));
  console.log('\n' + '═'.repeat(70));
  console.log('Número con varias fichas que solo quiere saber su hora');
  console.log('═'.repeat(70));
  VARIAS_FICHAS = true;
  flujos.clear(); salidas = [];
  const menu = hacerMenu({ intencion: 'consultar', especialidad: null, profesional: null, confianza: 'alta' });
  const ctx = { jid: 'x@lid', telefono: '56937540800' };
  await menu.manejar(null, ctx, 'solo queria saber mi hora gracias');
  console.log('👤 "solo queria saber mi hora gracias"');
  console.log('🤖 ' + (salidas.at(-1) || '(nada)').split('\n')[0]);
  salidas = [];
  await menu.manejar(null, ctx, '1');
  console.log('👤 "1"');
  console.log('🤖 ' + (salidas.at(-1) || '(nada)'));
  console.log('\nDebe decirle su hora. Si dice "¿Cuál quiere cambiar?", sigue roto.');
  VARIAS_FICHAS = false;
})();

// ── Corregir la especialidad en mitad del flujo ─────────────────────────────
(async () => {
  await new Promise((r) => setTimeout(r, 900));
  console.log('\n' + '═'.repeat(70));
  console.log('Corregir en mitad del flujo');
  console.log('═'.repeat(70));
  VARIAS_FICHAS = false;

  const CASOS = [
    ['prof', { especialidad: 'General', profesionales: [{ id: 'p-tamara', nombre: 'Dra. Tamara Gómez' }] },
     'no, control de ortodoncia',
     { intencion: 'agendar', especialidad: 'Ortodoncia', profesional: null, confianza: 'alta' },
     'debe CAMBIAR a ortodoncia'],
    ['prof', { especialidad: 'Ortodoncia', profesionales: [{ id: 'p-barbara', nombre: 'Dra. Bárbara Leal' }] },
     'mejor con la dra barbara',
     { intencion: 'agendar', especialidad: 'Ortodoncia', profesional: 'Dra. Bárbara Leal', confianza: 'alta' },
     'nombra a alguien de la misma lista: debe ir a sus días'],
    ['prof', { especialidad: 'Ortodoncia', profesionales: [{ id: 'p-barbara', nombre: 'Dra. Bárbara Leal' }] },
     'cualquiera que tenga antes',
     { intencion: 'agendar', especialidad: 'Ortodoncia', profesional: null, confianza: 'alta' },
     'no corrige nada: NO debe reiniciar'],
  ];

  for (const [paso, datos, texto, resp, esperado] of CASOS) {
    flujos.clear(); salidas = [];
    flujos.set('x@lid', { paso, datos, intentos: 0 });
    const menu = hacerMenu(resp);
    await menu.manejar(null, { jid: 'x@lid', telefono: '56937540800' }, texto);
    console.log('─'.repeat(70));
    console.log(`   (en "${paso}", ${datos.especialidad})  👤 "${texto}"`);
    console.log(`   esperado: ${esperado}`);
    console.log(`🤖 ${(salidas.at(-1) || '(nada)').split('\n')[0]}`);
  }
})();
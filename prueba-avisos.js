// Avisos automáticos de AureoDent que salen del número del bot.
// Sin internet, sin la base real, sin WhatsApp.   node prueba-avisos.js
const fs = require('fs');
const { tipoAviso, profesionalDelAviso } = require('./avisos-clinica.js');
const { crearMenu } = require('./menu.js');
const { baseFalsa } = require('./base-falsa.js');

let bien = 0, mal = 0;
function ok(cond, nombre, extra = '') {
  if (cond) { bien += 1; console.log(`✓ ${nombre}`); }
  else { mal += 1; console.log(`✗ ${nombre}${extra ? '\n   ' + extra : ''}`); }
}

// ── 1. reconocer los avisos ─────────────────────────────────────────────────
const JOHANA = 'Hola Johana, ¿cómo estás? Te saluda el equipo de Clínica Dignidad. El lunes 21 de diciembre te esperábamos a las 11:30 hrs para tu cita con el/la Dr(a). TAMARA BELEN GOMEZ HUENCHUAL y no pudiste asistir.\n\nEntendemos que pueden surgir imprevistos 🙂 ¿Quieres que te ayudemos a buscar otra hora? Respóndenos este mensaje y te ayudamos a reagendar.\n\nO si prefieres, puedes elegir tu nueva hora tú mismo en este enlace (dura 7 días):\nhttps://agendar.clinicadignidad.cl/reagendar/XXXXXXXX\n\n¡Saludos! 🦷';

const AVISOS = [
  [JOHANA, 'inasistencia'],
  ['Hola Francisco 😊 Te saludamos desde Clínica Dignidad. Hoy te esperábamos a las 08:45 hrs para tu cita con el/la Dr(a). TAMARA BELEN GOMEZ HUENCHUAL y no pudiste asistir.\n\nEntendemos que pueden surgir imprevistos 🙂 ¿Te ayudamos a reagendar? Respóndenos este mensaje y te ayudamos a reagendar.', 'inasistencia'],
  ['Buenas tardes Ana, te escribimos de Clínica Dignidad. Ayer te esperábamos a las 10:00 hrs para tu cita con el/la Dr(a). VICTOR EDUARDO MORGADO AHUMADA y no pudiste asistir.', 'inasistencia'],
  ['Hola Luis, te saludamos de Clínica Dignidad. El 3 de diciembre te esperábamos para tu cita y no pudiste asistir. Entendemos que pueden surgir imprevistos 🙂 ¿Te ayudamos a buscar una nueva hora?', 'inasistencia'],
  ['Hola Pedro, te saludamos de Clínica Dignidad. Te esperábamos para tu evaluación de implantes del 2 de diciembre. ¿Quieres que te agendemos una nueva hora?', 'inasistencia'],
  ['Hola Marta, te escribimos de Clínica Dignidad. Se liberó una hora con el/la Dr(a). MOYRA CANALES el martes 23 a las 10:00.\n\n¿Te acomoda? Respóndenos este mensaje y te la reservamos.', 'hora_liberada'],
  ['Hola Carla 😊 Te saludamos desde Clínica Dignidad. Queremos saber cómo vas con tu tratamiento de ortodoncia. Mientras antes lo retomes, mejor para tu salud oral. ¿Quieres que te busquemos una hora?', 'ofrece_hora'],
  ['Hola Juan, te saludamos de Clínica Dignidad. Ha pasado un tiempo desde que conversamos sobre tu tratamiento. Si quieres retomarlo, solo respóndenos este mensaje y te ayudamos.', 'ofrece_hora'],
  ['Hola Rosa, te escribimos de Clínica Dignidad. Puedes elegir una nueva hora para tu cita en este enlace: https://agendar.clinicadignidad.cl/reagendar/abc', 'ofrece_hora'],
  ['¡Feliz cumpleaños, Ana! 🎉🎂 Todo el equipo de Clínica Dignidad te desea un muy feliz día.', 'otro'],
  ['Hola Ana, gracias por atenderte en Clínica Dignidad 💙. ¿Nos ayudarías dejando tu opinión en Google?', 'otro'],
];
for (const [t, esperado] of AVISOS) {
  const r = tipoAviso(t);
  ok(r === esperado, `aviso → ${esperado}: "${t.slice(0, 60)}…"`, `salió ${r}`);
}

// Recepción escribiendo a mano: NO es un aviso, el bot se tiene que pausar
const A_MANO = [
  'Hola Johana, sí, le queda hora el martes a las 10',
  'ok', 'Buenas tardes, le llamo en un rato',
  'Le confirmo su hora del lunes con la Dra. Tamara',
  'Hola, somos de la clínica. ¿Le acomoda el jueves?',
  'Lamentablemente la doctora no atiende ese día',
];
for (const t of A_MANO) ok(tipoAviso(t) === null, `a mano, se pausa: "${t}"`, `salió ${tipoAviso(t)}`);

ok(profesionalDelAviso(JOHANA) === 'TAMARA BELEN GOMEZ HUENCHUAL',
  'saca el nombre del profesional del aviso', `salió ${profesionalDelAviso(JOHANA)}`);
ok(profesionalDelAviso(AVISOS[3][0]) === null, 'sin profesional en el aviso → null',
  `salió ${profesionalDelAviso(AVISOS[3][0])}`);

// ── 2. lo que pasa cuando el paciente responde ──────────────────────────────
function sesion(op = {}) {
  const b = baseFalsa(op);
  const dicho = [];
  const derivados = [];
  const menu = crearMenu({
    supabase: { rpc: async (fn, a) => {
      // imita que el flujo se venció para la ventana corta de 30 minutos
      if (fn === 'bot_flujo_leer' && op.vencido) {
        const f = b.flujos.get(a.p_phone);
        if (f && a.p_minutos <= 60) return { data: { vencido: true, paso_anterior: f.paso, minutos: op.vencido }, error: null };
      }
      // imita la base real: con el nombre entero no responde, y "belen"
      // calza con otra profesional
      if (fn === 'bot_profesional_por_texto' && op.nombreAmbiguo) {
        const t = String(a.p_texto || '').toLowerCase();
        if (/\s/.test(t.trim())) return { data: null, error: null };
        if (t === 'belen') return { data: { profesional_user_id: 'p4', nombre: 'MOYRA BELEN CANALES' }, error: null };
      }
      return { data: await b.rpc(fn, a), error: null };
    } },
    enviar: async (s, j, t) => { dicho.push(t); },
    avisarRecepcion: async (s, t) => { derivados.push(t); }, avisarAuditoria: async () => {},
    pausarBot: async () => {}, clasificar: null,
    cfg: { pausaHumanoMin: 45, esperaRecepcionMin: 5 },
  });
  const ctx = { jid: '56937540800@s.whatsapp.net', telefono: '56937540800' };
  return {
    b, dicho, derivados, menu, ctx,
    async decir(t) { dicho.length = 0; await menu.manejar(null, ctx, t); return dicho.join('\n'); },
    paso() { return b.flujos.get(ctx.jid)?.paso || '(sin flujo)'; },
  };
}

(async () => {
  {
    const s = sesion();
    await s.menu.registrarAviso(s.ctx.jid, tipoAviso(JOHANA), JOHANA);
    const r = await s.decir('Si otra hora por favor');
    ok(/otra hora con Dra\. Tamara Gómez/.test(r), 'Johana: "Si otra hora por favor" → otra hora con la misma doctora', r);
    ok(/¿Qué día le acomoda/.test(r) && s.paso() === 'dia', 'Johana: le muestra los días', `paso ${s.paso()}\n${r}`);
    const r2 = await s.decir('1');
    ok(/hora|Hora/.test(r2) && s.paso() === 'hora', 'Johana: elige el día y le muestra las horas', `paso ${s.paso()}\n${r2}`);
  }
  {
    const s = sesion({ nombreAmbiguo: true });
    await s.menu.registrarAviso(s.ctx.jid, 'inasistencia', JOHANA);
    const r = await s.decir('Si otra hora por favor');
    ok(/otra hora con Dra\. Tamara Gómez/.test(r), 'nombre entero ambiguo: gana la que calza con más palabras', r);
  }
const SEG = AVISOS[3][0].replace('para tu cita', 'para tu cita con el/la Dr(a). TAMARA BELEN GOMEZ HUENCHUAL');
ok(tipoAviso(SEG) === 'inasistencia' && profesionalDelAviso(SEG) === 'TAMARA BELEN GOMEZ HUENCHUAL', 'Seguimiento: clasifica y extrae profesional');
const ss = sesion(); await ss.menu.registrarAviso(ss.ctx.jid, tipoAviso(SEG), SEG);
const rr = await ss.decir('Sí por favor'); ok(/otra hora con Dra\. Tamara Gómez/.test(rr), 'Seguimiento ofrece la misma profesional', rr);
  for (const t of ['si', 'Sí por favor', 'ya', 'dale', 'quiero reagendar', 'me gustaria otra hora', 'ok gracias', 'bueno']) {
    const s = sesion();
    await s.menu.registrarAviso(s.ctx.jid, 'inasistencia', JOHANA);
    const r = await s.decir(t);
    ok(/otra hora con/.test(r), `acepta: "${t}"`, r);
  }
  for (const t of ['no gracias', 'No', 'por ahora no', 'después le escribo']) {
    const s = sesion();
    await s.menu.registrarAviso(s.ctx.jid, 'inasistencia', JOHANA);
    const r = await s.decir(t);
    ok(/no se preocupe/.test(r) && s.paso() === '(sin flujo)', `no quiere: "${t}"`, `paso ${s.paso()}\n${r}`);
  }
  {
    const s = sesion();
    await s.menu.registrarAviso(s.ctx.jid, 'inasistencia', JOHANA);
    const r = await s.decir('hola');
    ok(/número de lo que necesita/.test(r), 'algo que no responde el aviso → menú normal', r);
  }
  {
    const s = sesion();
    await s.menu.registrarAviso(s.ctx.jid, 'inasistencia', JOHANA);
    const r = await s.decir('me duele mucho la muela');
    ok(/dolor/.test(r) && s.derivados.some((d) => /URGENCIA/.test(d)), 'una urgencia gana sobre el aviso', r);
  }
  {
    const s = sesion();
    await s.menu.registrarAviso(s.ctx.jid, 'ofrece_hora', 'Hola Carla, te saludamos de Clínica Dignidad. ¿Quieres que te busquemos una hora?');
    const r = await s.decir('si');
    ok(/Le busco una hora/.test(r) && s.paso() === 'esp', 'presupuesto sin profesional → especialidades', `paso ${s.paso()}\n${r}`);
  }
  {
    const s = sesion();
    await s.menu.registrarAviso(s.ctx.jid, 'hora_liberada', AVISOS[5][0]);
    await s.decir('sí me sirve');
    ok(s.derivados.some((d) => /hora liberada/.test(d)), 'hora liberada: "sí" → avisa a recepción para confirmarla');
  }
  {
    const s = sesion({ vencido: 300 });   // respondió 5 horas después
    await s.menu.registrarAviso(s.ctx.jid, 'inasistencia', JOHANA);
    const r = await s.decir('Si otra hora por favor');
    ok(/otra hora con Dra\. Tamara Gómez/.test(r), 'responde horas después: igual recuerda el aviso', r);
  }
  {
    const s = sesion({ vencido: 6 * 24 * 60 });   // 6 días después
    await s.menu.registrarAviso(s.ctx.jid, 'inasistencia', JOHANA);
    const r = await s.decir('Si otra hora por favor');
    ok(!/otra hora con/.test(r), 'responde casi una semana después: ya no lo toma como respuesta al aviso', r);
  }

  // ── 3. comandos del grupo ─────────────────────────────────────────────────
  const src = fs.readFileSync(require.resolve('./index.js'), 'utf8');
  const linea = src.split('\n').find((l) => l.includes("if (/^\\/?bot\\s+(off|on|estado"));
  const re = eval(linea.trim().replace(/^if \(/, '').replace(/\.test\(cmd\)\) \{$/, ''));
  const SI = ['bot on', '/bot off', 'bot estado', 'bot ayuda', 'bot comandos', 'bot pausados',
    'bot responder 56912345678', 'bot responder 56912345678, 56987654321', 'bot disculpa 56912345678',
    'bot pausar 56912345678', 'bot pausar 56912345678 120', 'bot libre', 'bot libre 56912345678',
    'bot reporte semana', 'bot gasto'];
  const NO = ['bot responder', 'bot hola', 'hola bot', 'bot responder juan'];
  for (const c of SI) ok(re.test(c), `comando reconocido: "${c}"`);
  for (const c of NO) ok(!re.test(c), `no es comando: "${c}"`);
  // "responder" contiene "on": no puede prender el bot
  ok(!/^(on|prender)$/.test('responder'), '"bot responder" no prende el bot');

  console.log(`\n${bien} bien · ${mal} mal`);
  process.exit(mal ? 1 : 0);
})();

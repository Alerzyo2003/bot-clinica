/**
 * Simula el flujo del menú con datos reales de la clínica, sin red.
 * Uso: node prueba-menu.js
 */

const { crearMenu, extraerDatos, opcionElegida } = require('./menu');

// ── Datos tomados de la base real ────────────────────────────────────────────
const ESPECIALIDADES = [
  { especialidad: 'General', profesionales: 5 },
  { especialidad: 'Ortodoncia', profesionales: 3 },
  { especialidad: 'Endodoncia', profesionales: 2 },
  { especialidad: 'Implantología', profesionales: 3 },
  { especialidad: 'Rehabilitación oral', profesionales: 2 },
  { especialidad: 'Podología', profesionales: 1 },
];

const PROFS = {
  ortodoncia: [
    { profesional_user_id: 'u-morgado', nombre_mostrar: 'Dr. Víctor Morgado', dias: 'viernes' },
    { profesional_user_id: 'u-leal', nombre_mostrar: 'Dra. Bárbara Leal', dias: 'miércoles' },
    { profesional_user_id: 'u-moraga', nombre_mostrar: 'Dra. Valeska Moraga', dias: 'martes, viernes' },
  ],
  podologia: [
    { profesional_user_id: 'u-marin', nombre_mostrar: 'Podóloga Saira Marín', dias: 'lunes, sábado' },
  ],
};

const HORAS_LEAL = [
  { fecha: '2026-12-09', dia: 'miercoles', hora: '08:30', profesional: 'Dra. Bárbara Leal', especialidad: 'Ortodoncia', profesional_user_id: 'u-leal' },
  { fecha: '2026-12-09', dia: 'miercoles', hora: '09:00', profesional: 'Dra. Bárbara Leal', especialidad: 'Ortodoncia', profesional_user_id: 'u-leal' },
  { fecha: '2026-12-16', dia: 'miercoles', hora: '14:00', profesional: 'Dra. Bárbara Leal', especialidad: 'Ortodoncia', profesional_user_id: 'u-leal' },
];

// ── Estado simulado ──────────────────────────────────────────────────────────
let escenario = 'paciente_nuevo';
const flujos = new Map();
const enviados = [];
const avisos = [];

const supabase = {
  rpc: async (fn, a) => {
    switch (fn) {
      case 'bot_flujo_leer':
        return { data: flujos.get(a.p_phone) || null, error: null };
      case 'bot_flujo_guardar':
        flujos.set(a.p_phone, { paso: a.p_paso, datos: a.p_datos, intentos: a.p_intentos });
        return { data: null, error: null };
      case 'bot_flujo_borrar':
        flujos.delete(a.p_phone);
        return { data: null, error: null };
      case 'bot_menu_especialidades':
        return { data: ESPECIALIDADES, error: null };
      case 'bot_menu_profesionales':
        return { data: PROFS[a.p_especialidad.toLowerCase().replace('í', 'i')] || PROFS.ortodoncia, error: null };
      case 'bot_proximas_horas':
        return { data: HORAS_LEAL, error: null };
      case 'bot_resolver_paciente':
        if (escenario === 'familia' && !a.p_rut) {
          return { data: { ok: false, pedir_rut: true, motivo: 'varias fichas' }, error: null };
        }
        if (escenario === 'paciente_nuevo' && !a.p_rut) {
          return { data: { ok: false, sin_ficha: true, motivo: 'sin ficha' }, error: null };
        }
        return { data: { ok: true, paciente_id: 'p-1', nombre: 'Ana Soto' }, error: null };
      case 'bot_agendar':
        if (escenario === 'ya_tiene') {
          return { data: { ok: false, usar_reagendar: true,
            horas_que_ya_tiene: [{ cita_id: 'c-1', inicio: '2026-12-08 14:00', motivo: 'Evaluación' }] }, error: null };
        }
        return { data: { ok: true, cita_id: 'c-9', paciente: 'Ana Soto', paciente_nuevo: escenario === 'paciente_nuevo',
          profesional: 'Dra. Bárbara Leal', inicio: '09-12-2026 08:30' }, error: null };
      case 'bot_mis_citas':
        return { data: { ok: true, paciente: 'Ana Soto', citas: [
          { cita_id: 'c-1', inicio: '2026-12-08 14:00', motivo: 'Evaluación General',
            profesional: 'Dr. Isaac Leyton', profesional_user_id: 'u-leyton' }] }, error: null };
      case 'bot_cancelar':
        return { data: { ok: true, anulada: '08-12-2026 14:00', paciente: 'Ana Soto' }, error: null };
      case 'bot_reagendar':
        return { data: { ok: true, paciente: 'Ana Soto', antes: '08-12-2026 14:00', ahora: '09-12-2026 08:30' }, error: null };
      default:
        return { data: null, error: null };
    }
  },
  from: () => ({ insert: async () => ({}), upsert: async () => ({}) }),
};

const sock = { sendMessage: async () => ({ key: { id: 'x' } }), sendPresenceUpdate: async () => {} };
const enviar = async (_s, _jid, texto) => { enviados.push(texto); };
const avisarRecepcion = async (_s, texto) => { avisos.push('[ACCION] ' + texto); };
const avisarAuditoria = async (_s, texto) => { avisos.push('[REGISTRO] ' + texto); };
const pausarBot = async () => {};

const menu = crearMenu({ supabase, enviar, avisarRecepcion, avisarAuditoria, pausarBot, cfg: { pausaHumanoMin: 45 } });
const ctx = { jid: '56900000000@s.whatsapp.net', telefono: '56900000000' };

async function conversar(titulo, mensajes, esc = 'paciente_nuevo') {
  escenario = esc;
  flujos.clear();
  enviados.length = 0;
  avisos.length = 0;
  console.log(`\n${'═'.repeat(70)}\n${titulo}\n${'═'.repeat(70)}`);
  for (const m of mensajes) {
    console.log(`\n👤 ${m}`);
    await menu.manejar(sock, ctx, m);
    const nuevos = enviados.splice(0);
    for (const e of nuevos) console.log(`🤖 ${e.replace(/\n/g, '\n   ')}`);
  }
  if (avisos.length) {
    console.log('\n📣 avisos al grupo:');
    for (const a of avisos) console.log(`   ${a.replace(/\n/g, ' | ')}`);
  }
}

(async () => {
  await conversar('A · Agendar, paciente nuevo, ortodoncia con la Dra. Leal',
    ['hola', '1', '2', '2', '1', 'Ana Soto, 12.345.678-5, 14/03/1991, ana.soto@correo.cl']);

  await conversar('B · Agendar, paciente con ficha (no le pide datos)',
    ['hola', '1', '2', '2', '1'], 'con_ficha');

  await conversar('C · Especialidad con un solo profesional (se salta el paso)',
    ['buenas', '1', '6'], 'con_ficha');

  await conversar('D · Número compartido por una familia: pide RUT',
    ['hola', '1', '2', '2', '1'], 'familia');

  await conversar('E · Anular una hora',
    ['hola', '2', '1', '1'], 'con_ficha');

  await conversar('F · Cambiar una hora',
    ['hola', '3', '1', '1'], 'con_ficha');

  await conversar('G · Ya tiene hora: le ofrece cambiarla o dejar las dos',
    ['hola', '1', '2', '2', '1'], 'ya_tiene');

  await conversar('H · Dolor: deriva de inmediato, sin menú',
    ['hola', 'me duele mucho la muela']);

  await conversar('H2 · Texto que no es urgencia: insiste una vez y deriva',
    ['hola', 'cuanto cuesta una limpieza', 'dime el precio']);

  await conversar('H3 · Dolor como primer mensaje, sin pasar por el menú',
    ['tengo la cara hinchada y me duele', '1']);

  await conversar('H4 · Pide una persona',
    ['hola', 'necesito hablar con una persona']);

  await conversar('I · Pide hablar con recepción',
    ['hola', '4']);

  await conversar('J · Opción que no existe, y volver al menú',
    ['hola', '7', '0', '1', '0']);

  console.log(`\n${'═'.repeat(70)}\nExtracción de datos\n${'═'.repeat(70)}`);
  for (const t of [
    'Ana Soto, 12.345.678-5, 14/03/1991, ana.soto@correo.cl',
    'Juan Pérez 16268316-0 05-05-1980 juan@mail.cl',
    'soy Pedro, mi correo es pedro@x.cl',
    'Ana Soto 12.345.678-5 ana@correo.cl',
  ]) {
    const d = extraerDatos(t);
    console.log(`\n"${t}"`);
    console.log('  →', JSON.stringify({ nombre: d.nombre, apellido: d.apellido, rut: d.rut,
      nac: d.fecha_nacimiento, email: d.email, faltan: d.faltan }));
  }
})();
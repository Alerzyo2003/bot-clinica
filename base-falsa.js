// Base de datos falsa y conversador, compartidos por las pruebas.
// No usa internet, ni la base real, ni la IA.
const { crearMenu } = require('./menu.js');

const PROFS = [
  { profesional_user_id: 'p1', nombre_mostrar: 'Dr. Isaac Leyton',   dias: 'martes, sábado' },
  { profesional_user_id: 'p2', nombre_mostrar: 'Dr. Patricio Yavar', dias: 'miércoles, sábado' },
  { profesional_user_id: 'p3', nombre_mostrar: 'Dr. Paulo Cerda',    dias: 'miércoles' },
  { profesional_user_id: 'p4', nombre_mostrar: 'Dra. Moyra Canales', dias: 'martes, miércoles' },
  { profesional_user_id: 'p5', nombre_mostrar: 'Dra. Tamara Gómez',  dias: 'lunes, viernes, sábado' },
];
const DIAS = [
  { dia: 'martes',    fecha: '2026-12-08', primera: '09:00:00', ultima: '17:30:00', cupos: 6 },
  { dia: 'miércoles', fecha: '2026-12-09', primera: '09:00:00', ultima: '17:30:00', cupos: 6 },
  { dia: 'jueves',    fecha: '2026-12-10', primera: '09:00:00', ultima: '17:30:00', cupos: 6 },
];
const HORAS = ['09:00', '10:30', '11:00', '14:00', '16:30', '17:30'];

function baseFalsa(op = {}) {
  const flujos = new Map();
  const eventos = [];
  const agendadas = [];
  return {
    eventos, agendadas, flujos,
    rpc: async (fn, a) => {
      // Simula que la base se cae justo en una llamada, para ver si el bot
      // alcanza a decirle algo al paciente o lo deja esperando.
      if (op.fallaRpc && (op.fallaRpc === fn || (Array.isArray(op.fallaRpc) && op.fallaRpc.includes(fn)))) {
        throw new Error(`falla simulada en ${fn}`);
      }
      // Falla solo la primera vez: sirve para probar que el reintento sirve
      if (op.fallaRpcUnaVez === fn) {
        op.fallaRpcUnaVez = null;
        throw new Error(`falla pasajera en ${fn}`);
      }
      switch (fn) {
        case 'bot_flujo_leer': return flujos.get(a.p_phone) || null;
        case 'bot_flujo_guardar':
          flujos.set(a.p_phone, { paso: a.p_paso, datos: a.p_datos, intentos: a.p_intentos });
          return null;
        case 'bot_flujo_borrar': flujos.delete(a.p_phone); return null;
        case 'bot_registrar_evento': eventos.push(`${a.p_tipo}|${a.p_detalle || ''}`); return null;
        case 'bot_menu_especialidades':
          return [{ especialidad: 'General' }, { especialidad: 'Ortodoncia' },
                  { especialidad: 'Endodoncia' }, { especialidad: 'Rehabilitación oral' }];
        case 'bot_menu_profesionales': return PROFS;
        case 'bot_menu_todos':
          return PROFS.map((p) => ({ especialidad: 'Ortodoncia', nombre_mostrar: p.nombre_mostrar,
                                     profesional_user_id: p.profesional_user_id }));
        case 'bot_duracion_min':
          // valores distintos a proposito, para poder ver cual se uso
          return { evaluacion: 15, control: 45, 'control ortodoncia': 20 }[a.p_tipo] || 30;
        case 'bot_profesional_por_texto': {
          // imita a la base: solo responde si calza con UNA persona
          const completos = {
            p1: 'isaac israel leyton lopez', p2: 'patricio yavar vega',
            p3: 'paulo cerda lopez', p4: 'moyra abril canales figueroa',
            p5: 'tamara belen gomez huenchual',
          };
          const txt = String(a.p_texto || '').toLowerCase();
          const hits = Object.entries(completos).filter(([, n]) =>
            n.split(' ').filter((w) => w.length >= 5).some((w) =>
              new RegExp(`\\b${w}\\b`).test(txt)));
          return hits.length === 1
            ? { profesional_user_id: hits[0][0], nombre: hits[0][1] } : null;
        }
        case 'bot_tiene_historial':
          return { tiene: Boolean(op.conHistorial), con_profesional: false,
                   citas: op.conHistorial ? 7 : 0 };
        case 'bot_tipo_motivo': return 'control';
        case 'bot_dias_disponibles': {
          if (!op.agendaLarga) return DIAS;
          // Agenda que sigue y sigue: martes y sábados, para poder pasar
          // páginas hasta chocar con el tope de cuatro meses.
          const hoy = new Date();
          hoy.setUTCHours(12, 0, 0, 0);
          let d = a.p_desde ? new Date(a.p_desde + 'T12:00:00Z') : new Date(hoy);
          const out = [];
          const NOMBRE = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
          while (out.length < 6) {
            d = new Date(d.getTime() + 86400000);
            if (![2, 6].includes(d.getUTCDay())) continue;
            out.push({ dia: NOMBRE[d.getUTCDay()], fecha: d.toISOString().slice(0, 10),
                       primera: '09:00:00', ultima: '17:30:00', cupos: 6 });
            if (out.length >= 6) break;
          }
          return out;
        }
        case 'bot_horas_del_dia':
          return HORAS.map((h) => ({ fecha: a.p_fecha, dia: 'martes', hora: h,
                                     profesional_user_id: 'p4', profesional: 'Dra. Moyra Canales' }));
        case 'bot_horas_de_profesional':
        case 'bot_proximas_horas':
          return HORAS.slice(0, 5).map((h, i) => ({
            fecha: DIAS[i % 3].fecha, dia: DIAS[i % 3].dia, hora: h,
            profesional_user_id: 'p4', profesional: 'Dra. Moyra Canales' }));
        case 'bot_resolver_paciente':
          return op.pacienteNuevo
            ? { ok: false, sin_ficha: true, motivo: 'Este numero no tiene ficha.' }
            : { ok: true, paciente_id: 1, nombre: 'ALEXIS ROMERO' };
        case 'bot_agendar':
          if (op.rutInvalido && !op.yaAviso) { op.yaAviso = true; return { ok: false, rut_invalido: true }; }
          agendadas.push(`${a.p_inicio} ${a.p_duracion_min}min motivo="${a.p_motivo}" | rut=${a.p_rut} ` +
                         `nac=${a.p_fecha_nacimiento} mail=${a.p_email} ` +
                         `nombre=${a.p_nombre} ${a.p_apellido}`);
          return { ok: true, etiqueta: 'martes 8/12 a las 10:30', profesional: 'Dra. Moyra Canales',
                   paciente: 'ALEXIS ROMERO' };
        case 'bot_situacion_recordatorio':
          return op.recordatorio
            ? { pendientes: [{ cita_id: 'c1', inicio: '2026-12-15 10:30:00',
                               profesional: 'Dra. Moyra Canales',
                               motivo: 'Control Ortodoncia' }],
                confirmadas: [], anuladas: [] }
            : { pendientes: [], confirmadas: [], anuladas: [] };
        case 'bot_citas_por_confirmar':
          return op.recordatorio
            ? [{ cita_id: 'c1', inicio: '2026-12-15 10:30:00',
                 profesional: 'Dra. Moyra Canales', motivo: 'Control Ortodoncia' }]
            : [];
        case 'bot_marcar_recordatorio': return null;
        case 'bot_mis_citas':
          return op.citas
            ? { citas: [
                { cita_id: 'c1', inicio: '2026-12-15 10:30:00',
                  profesional: 'Dra. Moyra Canales', profesional_user_id: 'p4',
                  motivo: 'Control Ortodoncia' },
                { cita_id: 'c2', inicio: '2027-01-08 16:00:00',
                  profesional: 'Dr. Isaac Leyton', profesional_user_id: 'p1',
                  motivo: 'Evaluación general' },
              ] }
            : { citas: [] };
        case 'bot_cancelar': return { ok: true, etiqueta: '15/12/2026 a las 10:30' };
        case 'bot_reagendar':
          return { ok: true, etiqueta: 'martes 8/12 a las 10:30',
                   profesional: 'Dra. Moyra Canales' };
        case 'bot_soltar_cita': return { ok: true };
        case 'bot_cambiar_por_otra':
          return { ok: true, etiqueta: 'martes 8/12 a las 10:30',
                   profesional: 'Dra. Moyra Canales' };
        case 'bot_confirmar_cita': return { ok: true, etiqueta: '15/12/2026 a las 10:30' };
        case 'bot_fichas_del_numero':
          return op.variasFichas
            ? [{ paciente_id: 1, nombre: 'ALEXIS ROMERO', rut: '20791085-6' },
               { paciente_id: 2, nombre: 'MARIA SOTO', rut: '12345678-5' }]
            : [];
        default: throw new Error(`rpc no simulada: ${fn}`);
      }
    },
  };
}

async function conversa(mensajes, op = {}) {
  const b = baseFalsa(op);
  const dicho = [];
  const menu = crearMenu({
    supabase: { rpc: async (fn, a) => ({ data: await b.rpc(fn, a), error: null }) },
    enviar: async (s, j, t) => { dicho.push(t); },
    avisarRecepcion: async () => {}, avisarAuditoria: async () => {},
    pausarBot: async () => {}, clasificar: null,
    cfg: { pausaHumanoMin: 45, esperaRecepcionMin: 5 },
  });
  const ctx = { jid: '56937540800@s.whatsapp.net', telefono: '56937540800' };
  for (const m of mensajes) {
    dicho.push(`👤 ${m}`);
    await menu.manejar(null, ctx, m);
  }
  return { dicho, ...b };
}


// Sesión paso a paso, con la posibilidad de guardar y restaurar el estado.
// Sirve para recorrer el árbol de respuestas sin reejecutar la conversación
// completa en cada rama: se guarda el estado, se prueba una respuesta y se
// vuelve atrás.
function crearSesion(op = {}) {
  const b = baseFalsa(op);
  let dicho = [];
  const menu = crearMenu({
    supabase: { rpc: async (fn, a) => ({ data: await b.rpc(fn, a), error: null }) },
    enviar: async (s, j, t) => { dicho.push(t); },
    avisarRecepcion: async () => {}, avisarAuditoria: async () => {},
    pausarBot: async () => {}, clasificar: null,
    cfg: { pausaHumanoMin: 45, esperaRecepcionMin: 5 },
  });
  const ctx = { jid: '56937540800@s.whatsapp.net', telefono: '56937540800' };

  return {
    // Manda un mensaje y devuelve SOLO lo que el bot contestó a ese mensaje
    async decir(texto) {
      dicho = [];
      await menu.manejar(null, ctx, texto);
      return dicho.join('\n');
    },

    // Lo mismo, pero con la red que pone index.js alrededor del menú: si el
    // menú revienta, el paciente recibe el aviso de problema técnico. Esto es
    // lo que de verdad le llega a la persona.
    async decirConRed(texto) {
      dicho = [];
      try {
        await menu.manejar(null, ctx, texto);
      } catch (e) {
        dicho.push('Tuve un problema técnico. Le aviso a recepción para que la contacten.');
        return { texto: dicho.join('\n'), reventó: true, error: e.message };
      }
      return { texto: dicho.join('\n'), reventó: false };
    },
    paso() {
      const f = [...b.flujos.values()];
      return f.length ? f[0].paso : '(sin flujo)';
    },
    guardarEstado() {
      return JSON.stringify({
        flujos: [...b.flujos.entries()],
        eventos: b.eventos.length,
        agendadas: b.agendadas.length,
      });
    },
    volverA(estado) {
      const e = JSON.parse(estado);
      b.flujos.clear();
      for (const [k, v] of e.flujos) b.flujos.set(k, v);
      b.eventos.length = e.eventos;
      b.agendadas.length = e.agendadas;
    },
    eventos: b.eventos,
    agendadas: b.agendadas,
  };
}

module.exports = { conversa, baseFalsa, crearSesion, PROFS, DIAS, HORAS };
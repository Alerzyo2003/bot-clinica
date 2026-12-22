// Mensajes que salen de la app de la clinica (agenda, recordatorios,
// seguimiento). Se mandan desde WhatsApp Web con el mismo numero al que esta
// vinculado el bot, asi que al bot le llegan como mensajes propios. Sin esta
// lista, cada uno de ellos pausa al bot 20 minutos para ese paciente, y el que
// responde "si voy" o "si, busquenme hora" se queda sin respuesta.
//
// Las frases son LITERALES de las plantillas: nadie en recepcion escribe
// "te escribimos de Clínica Dignidad para" a mano. Por eso una respuesta
// escrita por una persona sigue pausando al bot, que es lo que corresponde.
const SENAS_MENSAJE_CLINICA = [
  // Enlaces de la clinica, en los dos dominios que usa la app
  /agendar\.clinicadignidad\.cl\/(confirmar|reagendar|agendar)/i,
  /confirmar-cita-dignidad\.vercel\.app/i,

  // Encabezados de plantilla
  /te escribimos de(sde)? clinica dignidad/i,
  /te escribimos desde clinica dignidad/i,
  /te salud(a|amos) (el equipo de |desde )?clinica dignidad/i,
  /te esperamos en clinica dignidad/i,

  // Cuerpos de plantilla
  /recordar tu cita/i,
  /recordatorio de (tu |su )?(cita|hora)/i,
  /confirma tu asistencia/i,
  /hemos agendado/i,
  /tu cita fue cambiada/i,
  /ha sido validada y agendada/i,
  /puedes elegir una nueva hora/i,
  /no pudiste asistir/i,
  /gracias por atenderte/i,
  /queriamos saber como vas con/i,
  /darle seguimiento a/i,
  /queremos acompanarte en el siguiente paso/i,
  /este numero es solo de avisos/i,
  /direccion: av\. venancia leiva/i,
];

// Sin tildes y en minusculas, para que calce igual venga como venga escrito
function sinTildes(t) {
  return String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/gu, '').toLowerCase();
}

function esRecordatorio(texto) {
  const t = sinTildes(texto);
  return SENAS_MENSAJE_CLINICA.some((re) => re.test(t));
}

// ── Mensajes automáticos de OTRAS empresas ─────────────────────────────────
// A la clínica le escriben bots de proveedores: la máquina de pago, el banco,
// el laboratorio. Si el bot les contesta, los dos bots se quedan hablando
// solos. Pasó de verdad: el bot de TUU y el nuestro se mandaron seis mensajes
// en 46 segundos, y paró solo porque el nuestro se rindió y derivó a recepción
// (dejando a ese chat pausado 45 minutos por nada).
const SENAS_BOT_AJENO = [
  /\beste canal solo\b/i,
  /\bpor este canal solo\b/i,
  /solo atiende consultas sobre/i,
  /cerraremos esta conversacion/i,
  /no recibimos tu respuesta/i,
  /\bmensaje automatico\b/i,
  /este es un mensaje automatizado/i,
  /no responda(s)? a este mensaje/i,
  /no responder a este mensaje/i,
  /para hablar con un (ejecutivo|asesor|agente)/i,
  /\btu codigo (de verificacion )?es\b/i,
  /codigo de verificacion/i,
  /no compartas este codigo/i,
  /\bchatbot\b/i,
  /\basistente virtual\b/i,
  /vuelve a escribirnos/i,
  // Vistas en producción: otro bot le escribió al nuestro el 9 y el 10 de
  // diciembre con este cierre, y el nuestro le contestó las dos veces.
  /la damos por cerrada/i,
  /no hemos podido seguir la conversacion/i,
  /damos por (cerrada|terminada) esta conversacion/i,
  /cerramos esta conversacion/i,
  /partimos de nuevo/i,
  /horario de atencion de nuestro canal/i,
];

// ¿Esto lo mandó el bot de otra empresa?
function esBotAjeno(texto) {
  return SENAS_BOT_AJENO.some((re) => re.test(sinTildes(texto)));
}

module.exports = {
  esRecordatorio, esBotAjeno, sinTildes,
  SENAS_MENSAJE_CLINICA, SENAS_BOT_AJENO,
};
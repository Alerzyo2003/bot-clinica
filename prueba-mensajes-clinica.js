// ¿Distingue un mensaje automático de la app de la clínica de una respuesta
// escrita a mano por recepción?
// Equivocarse en el primer sentido deja sin respuesta al paciente que contesta
// "sí voy". En el segundo, el bot habla encima de la persona que está
// atendiendo. Las dos clases se prueban aquí.  node prueba-mensajes-clinica.js
const { esRecordatorio, esBotAjeno } = require('./mensajes-clinica.js');

// Plantillas reales de la app, con los datos ya rellenados
const DE_LA_APP = [
  `Hola ARMANDO LEONARDO NÚÑEZ RAMMÍREZ, hemos agendado exitosamente tu cita con el/la Dr(a). JAIME ALEJANDRO SALAZAR CASTRO para el día Viernes 11 de diciembre a las 14:00 hrs.

📍 Dirección: Av. Venancia Leiva 1871, La Pintana.

¡Te esperamos en Clínica Dignidad!`,

  `Buenos días FRANCISCA MUÑOZ ABARCA, te escribimos de Clínica Dignidad para recordar tu cita con el/la Dr(a). SAIRA NURYELY MARIN GIRALDO MAÑANA martes 8 de diciembre a las 09:00 hrs.

📍 Dirección: Av. Venancia Leiva 1871, La Pintana.

⚠️ Importante: Debido a la alta demanda de horas, si tu cita no es confirmada el bloque será asignado a otro paciente.

Por favor confirma tu asistencia en el siguiente enlace:
https://agendar.clinicadignidad.cl/confirmar/fb73667b-1eef-46ad-be24-88718e666a4b?via=whatsapp`,

  `Alicia, buenas tardes. Te saluda el equipo de Clínica Dignidad. Puedes elegir una nueva hora para tu cita con el/la Dr(a). DIEGO SEBASTIAN TORRIJOS ALARCÓN en este enlace:
https://agendar.clinicadignidad.cl/reagendar/PtdV6US80yBARYThm1q3A-WNna3AAEJt

El enlace dura 7 días y sirve una sola vez. Si ningún horario te acomoda, respóndenos por aquí y te ayudamos.`,

  `Hola Marta, te escribimos de Clínica Dignidad para informarte que tu cita fue cambiada para el día Jueves 10 de diciembre a las 16:30 hrs con el/la Dr(a). MOYRA ABRIL CANALES FIGUEROA.

📍 Dirección: Av. Venancia Leiva 1871, La Pintana.

Por favor confirma tu asistencia en el siguiente enlace:
https://agendar.clinicadignidad.cl/confirmar/abc123?via=whatsapp`,

  `Hola Pedro, tu solicitud de hora para el día viernes 11 de diciembre a las 10:00 hrs ha sido validada y agendada con éxito.

Por favor confirma tu asistencia haciendo clic en el siguiente enlace:
https://agendar.clinicadignidad.cl/confirmar/xyz?via=whatsapp

¡Te esperamos en Clínica Dignidad!`,

  `Hola Juana, te escribimos de Clínica Dignidad. Ayer te esperábamos a las 15:00 hrs para tu cita con el/la Dr(a). ISAAC ISRAEL LEYTON y no pudiste asistir.

Entendemos que pueden surgir imprevistos 🙂 ¿Te gustaría que te busquemos una nueva hora? Respóndenos este mensaje y te ayudamos a reagendar.

¡Saludos! 🦷`,

  `Hola Luis ¡Gracias por atenderte con el/la Dr(a). PATRICIO YAVAR VEGA en Clínica Dignidad!

Nos encantaría saber cómo fue tu experiencia.`,

  `Hola Carla, te saluda el equipo de Clínica Dignidad. Queríamos saber cómo vas con tu tratamiento de ortodoncia. Mientras antes lo retomes, mejor para tu salud oral. ¿Quieres que te busquemos una hora?`,

  `Hola Rosa, ¿cómo estás? Te escribimos de Clínica Dignidad para darle seguimiento a tu presupuesto de prótesis. No postergarlo ayuda a cuidar tu salud oral y a evitar molestias más adelante. ¿Te ayudamos a encontrar una hora que te acomode?`,

  `Hola Diego 😊 Te saludamos desde Clínica Dignidad. Hace unos días conversamos sobre tu implante y queremos acompañarte en el siguiente paso. Cuidar tu salud oral a tiempo hace la diferencia. ¿Te buscamos una hora?`,

  `Hola Ana, hemos agendado tu cita con el/la Dr(a). TAMARA GOMEZ para MAÑANA a las 11:00 hrs.

📍 Dirección: Av. Venancia Leiva 1871, La Pintana.

Por favor confirma tu asistencia en el siguiente enlace:
https://agendar.clinicadignidad.cl/confirmar/qqq?via=whatsapp`,

  `Hola José, hemos agendado tu cita para el día lunes 14 de diciembre a las 09:30 hrs. ¡Te esperamos en Clínica Dignidad!`,

  `Hola Sofía, hemos agendado exitosamente tu cita con el/la Dr(a). VALESKA MORAGA para el día Sábado 12 de diciembre a las 14:15 hrs.

Por favor confirma tu asistencia en el siguiente enlace:
https://confirmar-cita-dignidad.vercel.app/confirmar/aaa111`,

  `Hola Mario, te escribimos de Clínica Dignidad para recordar tu cita. Para responder o pedir tu hora, escríbenos a nuestro WhatsApp oficial (+56 9 6646 7641), este número es solo de avisos.`,
];

// Lo que escribe una persona de recepción a mano. Estos SÍ tienen que pausar
// al bot: hay alguien atendiendo y el bot no debe hablar encima.
const DE_RECEPCION = [
  'sí, la tenemos agendada',
  'Hola! déjame revisar y te confirmo',
  'buenos días, en qué la puedo ayudar?',
  'ya le agendé la hora para el jueves a las 10',
  'el doctor no atiende los lunes',
  'sí, atendemos Fonasa',
  'la evaluación es gratis',
  'déjeme ver con la doctora y le aviso',
  'listo, quedó anulada',
  'perfecto, la esperamos',
  'disculpe la demora',
  'claro que sí',
  'no hay problema',
  'la llamo en un rato',
  'su hora es a las 15:00 con el doctor Leyton',
  'tiene que venir 10 minutos antes',
  'Av. Venancia Leiva 1871',
  'estamos en La Pintana, Av. Venancia Leiva 1871',
  'el valor depende de la evaluación',
  'gracias por avisar',
  'ok',
  'buenas tardes, ya la contacto',
  'le cambié la hora para el viernes',
  'sí, puede venir con su hijo',
];

// Bots de otras empresas que le escriben a la clínica. El bot NO les debe
// contestar: pasó con el de TUU y se mandaron seis mensajes en 46 segundos.
const DE_OTRO_BOT = [
  'Como no recibimos tu respuesta, cerraremos esta conversación por ahora 💬\n\nSi más adelante necesitas ayuda, puedes volver a escribirnos. ¡Hasta pronto! 👋✨',
  'Por este canal solo puedo ayudarte con temas de TUU y Haulmer.',
  'Este canal solo atiende consultas sobre TUU y Haulmer.',
  'Este es un mensaje automático, por favor no responda a este mensaje.',
  'Tu código de verificación es 482913. No compartas este código con nadie.',
  'Soy el asistente virtual del banco. ¿En qué te puedo ayudar?',
  'Para hablar con un ejecutivo, responde 1.',
  'Nuestro horario de atención de nuestro canal es de 9 a 18 hrs.',
  'Hola, soy un chatbot y estoy aquí para ayudarte.',
];

let mal = 0;
for (const m of DE_OTRO_BOT) {
  if (!esBotAjeno(m)) {
    mal++;
    console.log('\n✗ NO reconoció el bot de otra empresa (le va a contestar):');
    console.log('   "' + m.split('\n')[0].slice(0, 80) + '"');
  }
}
// Y un paciente de verdad nunca debe confundirse con un bot
for (const m of ['hola necesito una hora', 'si voy', 'gracias', 'cuanto sale un conducto',
                 'tienen hora para mañana?', 'me duele un diente', 'por este canal me atienden?',
                 'no me llego el codigo de la cita']) {
  if (esBotAjeno(m)) {
    mal++;
    console.log('\n✗ Confundió a un paciente con un bot: "' + m + '"');
  }
}

for (const m of DE_LA_APP) {
  if (!esRecordatorio(m)) {
    mal++;
    console.log('\n✗ NO reconoció un mensaje de la app (va a pausar al bot):');
    console.log('   ' + m.split('\n')[0].slice(0, 90) + '…');
  }
}
for (const m of DE_RECEPCION) {
  if (esRecordatorio(m)) {
    mal++;
    console.log(`\n✗ Confundió una respuesta de recepción con un mensaje automático:`);
    console.log(`   "${m}"`);
  }
}
console.log(`\n${DE_LA_APP.length} plantillas de la app · ${DE_RECEPCION.length} respuestas de recepción · ${DE_OTRO_BOT.length} bots ajenos`);
console.log(mal ? `${mal} mal` : 'Las distingue todas');
process.exit(mal ? 1 : 0);
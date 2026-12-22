// Mensajes automáticos que la app de la clínica (AureoDent) abre en WhatsApp
// y que recepción manda desde el MISMO número del bot.
//
// Para el bot, cualquier mensaje que sale de su número sin que lo haya escrito
// él es "recepción tomó el chat" y se calla. Con estos avisos eso está mal:
// el aviso le pide al paciente que responda, y si el bot se calla, el
// paciente queda sin respuesta. Aquí se reconocen por su texto.
//
// Las plantillas están en el repo de AureoDent: lib/mensajes.ts (saludos que
// cambian al azar), app/agenda/_components/utils.tsx, listaEspera.ts,
// app/seguimiento/_lib/reglas.ts y evalImplantes.ts. Si se agrega una
// plantilla nueva allá, conviene revisar que alguna de estas señales calce.

const normal = (t) => String(t || '')
  .normalize('NFD').replace(/[\u0300-\u036f]/gu, '')
  .toLowerCase();

// Cómo se presentan las plantillas. Recepción escribiendo a mano casi nunca
// arranca así, y si lo hace, lo peor que pasa es que el bot no se pausa.
const FIRMAS = [
  /\bte (escribimos|saludamos) (de|desde) clinica dignidad\b/u,
  /\bte saluda el equipo de clinica dignidad\b/u,
  /\btodo el equipo de clinica dignidad te desea\b/u,
  /\bgracias por atenderte en clinica dignidad\b/u,
  /\bte esperamos en clinica dignidad\b/u,
  /\bproximas horas disponibles en clinica dignidad\b/u,
  /agendar\.clinicadignidad\.cl\//u,
];

// "No asistió" (agenda, seguimiento y evaluación de implantes)
const INASISTENCIA = [
  /\bte esperabamos\b.*\bno pudiste (asistir|venir)\b/su,
  /\bte esperabamos para tu (cita|evaluacion)\b/u,
];

// "Se liberó una hora": el paciente que responde sí quiere ESA hora, y la
// tiene que confirmar una persona, porque se la gana el primero que contesta.
const HORA_LIBERADA = [/\bse libero una hora\b/u];

// Cualquier otro aviso que invita a tomar una hora
const OFRECE_HORA = [
  /\bagendar\.clinicadignidad\.cl\/reagendar\//u,
  /\bpuedes elegir una nueva hora\b/u,
  /\b(te|le) (agendamos|buscamos|reservamos|ayudamos a buscar|ayudamos a reagendar|ayudemos a buscar|busquemos|agendemos)\b/u,
  /\bquieres que te (agendemos|busquemos|ayudemos)\b/u,
  /\bte (acomoda|gustaria) que te (busquemos|agendemos)\b/u,
  /\bretomarlo\b/u,
];

function calza(lista, t) {
  return lista.some((re) => re.test(t));
}

/**
 * Qué clase de aviso automático es. null si no parece uno.
 *   'inasistencia'  → No asistió: ofrecerle otra hora
 *   'hora_liberada' → lista de espera: lo confirma recepción
 *   'ofrece_hora'   → presupuesto, control, reagendar: ofrecerle hora
 *   'otro'          → cumpleaños, reseña, saldo, confirmación, etc.
 */
function tipoAviso(texto) {
  const t = normal(texto);
  if (!t.trim()) return null;
  if (!calza(FIRMAS, t)) return null;
  if (calza(HORA_LIBERADA, t)) return 'hora_liberada';
  if (calza(INASISTENCIA, t)) return 'inasistencia';
  if (calza(OFRECE_HORA, t)) return 'ofrece_hora';
  return 'otro';
}

/**
 * El nombre del profesional, tal como lo escribe la plantilla:
 * "...para tu cita con el/la Dr(a). TAMARA BELEN GOMEZ HUENCHUAL y no pudiste..."
 * Devuelve solo el nombre, sin el resto del mensaje, para no confundir el
 * nombre del paciente con el de un profesional.
 */
function profesionalDelAviso(texto) {
  const s = String(texto || '');
  const m = /con (?:el\/la |el |la )?(?:Dr\(a\)\.?|Dra?\.|Doctora?|Podóloga|Podologa)?\s*([A-Za-zÁÉÍÓÚÑÜáéíóúñü][A-Za-zÁÉÍÓÚÑÜáéíóúñü' -]{2,80}?)(?:\s+y\s+no\s|\s*[.,\n]|\s+(?:el|para|a las)\s)/u.exec(s);
  if (!m) return null;
  const nombre = m[1].trim();
  // "con nosotros", "con tu tratamiento": no son nombres
  if (/^(nosotros|tu |su |el |la |los |las )/iu.test(nombre)) return null;
  return nombre;
}

module.exports = { tipoAviso, profesionalDelAviso, normal };

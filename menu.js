/**
 * Flujo de menú determinista. Sin IA: el recorrido lo controla este código.
 *
 * El paciente responde números. Cualquier cosa que no sea una opción válida se
 * deriva a recepción con su texto, para que una persona lo atienda.
 *
 * Pasos: menu → esp → prof → hora → (datos) → agendada
 *        menu → anular_cual → anular_confirmar
 *        menu → cambiar_cual → cambiar_hora
 *        quien (cuando el número tiene varias fichas, se elige por opción)
 */

// La base no deja agendar a mas de 120 dias. Si no se corta aqui, el paciente
// puede pasar paginas hasta mayo, elegir una fecha, entregar todos sus datos y
// recien ahi recibir un "no se puede". Se corta en 119 por el borde del dia.
const TOPE_DIAS = 119;

function dentroDelTope(fecha) {
  const hoy = new Date(hoyChile() + 'T12:00:00Z').getTime();
  const f = new Date(String(fecha).slice(0, 10) + 'T12:00:00Z').getTime();
  return Number.isFinite(f) && (f - hoy) / 86400000 <= TOPE_DIAS;
}

const ESPECIALIDAD_ETIQUETA = {
  'General': 'Evaluación o consulta general',
  'Ortodoncia': 'Ortodoncia (frenillos)',
  'Endodoncia': 'Endodoncia (tratamiento de conducto)',
  'Implantología': 'Implantes',
  'Rehabilitación oral': 'Prótesis y coronas',
  'Podología': 'Podología',
};

const MENU_PRINCIPAL =
  'Hola, soy el asistente de Clínica Dignidad 😊\n' +
  'Responda con el número de lo que necesita:\n\n' +
  '1 · Agendar una hora\n' +
  '2 · Anular una hora que ya tengo\n' +
  '3 · Cambiar mi hora a otro día\n' +
  '4 · Hablar con recepción';

const { profesionalDelAviso } = require('./avisos-clinica.js');

const PIE_VOLVER = '\n\n0 · Volver al menú';

// ───────────────────────────── utilidades ────────────────────────────────────

function soloDigitos(t) {
  return String(t || '').replace(/\D/g, '');
}

// Un número suelto, con o sin punto: "2", "2.", "opcion 2", "la 2"
function opcionElegida(texto) {
  const t = String(texto || '').trim().toLowerCase();
  const m = t.match(/^(?:la\s+|opcion\s+|opción\s+|n°\s*|nro\s*)?(\d{1,2})\s*[.)-]?$/);
  return m ? Number(m[1]) : null;
}

function listar(lineas) {
  return lineas.map((l, i) => `${i + 1} · ${l}`).join('\n');
}

const DIA_CORTO = {
  lunes: 'lunes', martes: 'martes', miercoles: 'miércoles',
  jueves: 'jueves', viernes: 'viernes', sabado: 'sábado', domingo: 'domingo',
};

function etiquetaHora(h) {
  const [a, m, d] = h.fecha.split('-');
  return `${DIA_CORTO[h.dia] || h.dia} ${Number(d)}/${Number(m)}, ${h.hora} hrs — ${h.nombre}`;
}

function capitalizar(t) {
  return String(t || '').charAt(0).toUpperCase() + String(t || '').slice(1);
}

function fechaCorta(f) {
  const p = String(f).slice(0, 10).split('-');
  return `${Number(p[2])}/${Number(p[1])}`;
}

// "lunes 7/12 — 16 horas, de 08:45 a 16:00"
function etiquetaDia(d) {
  const rango = d.primera && d.ultima
    ? `, de ${String(d.primera).slice(0, 5)} a ${String(d.ultima).slice(0, 5)}`
    : '';
  return `${d.dia} ${fechaCorta(d.fecha)} (${d.cupos} ${d.cupos === 1 ? 'hora' : 'horas'}${rango})`;
}

// El nombre de pila, para tratar al paciente por su nombre. Si por cualquier
// razón no viene (una ficha sin nombre, un campo nulo), no se saluda por
// nombre y ya: antes esto reventaba y el paciente recibía "tuve un problema
// técnico" justo al confirmar su hora.
function primerNombre(valor) {
  const n = String(valor ?? '').trim().split(/\s+/u)[0];
  return n && n !== 'null' && n !== 'undefined' ? n : null;
}

// "Entiendo, Ana." o "Entiendo." si no hay nombre
function saludoCon(valor) {
  const n = primerNombre(valor);
  return n ? `, ${n}` : '';
}

function etiquetaCita(c) {
  const f = String(c.inicio).slice(0, 10).split('-');
  const hora = String(c.inicio).slice(11, 16);
  return `${Number(f[2])}/${Number(f[1])}/${f[0]} a las ${hora} hrs${c.motivo ? ` — ${c.motivo}` : ''}`;
}

// Extrae los cuatro datos de un mensaje libre, sin IA
const MESES = {
  enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7,
  agosto: 8, septiembre: 9, setiembre: 9, octubre: 10, noviembre: 11, diciembre: 12,
};

// Dias del mes escritos con palabras: "el treinta de enero"
const DIA_PALABRA = {
  uno: 1, primero: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7,
  ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14,
  quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19,
  veinte: 20, veintiuno: 21, veintidos: 22, veintitres: 23, veinticuatro: 24,
  veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28,
  veintinueve: 29, treinta: 30, treintaiuno: 31,
};

// Digito verificador del RUT, el mismo calculo que hace la base
function rutValido(t) {
  const v = String(t || '').replace(/[^0-9kK]/gu, '').toUpperCase();
  if (v.length < 8 || v.length > 9) return false;
  const cuerpo = v.slice(0, -1);
  if (!/^\d+$/u.test(cuerpo)) return false;
  let suma = 0;
  let mult = 2;
  for (let i = cuerpo.length - 1; i >= 0; i--) {
    suma += Number(cuerpo[i]) * mult;
    mult = mult === 7 ? 2 : mult + 1;
  }
  const resto = 11 - (suma % 11);
  const esperado = resto === 11 ? '0' : resto === 10 ? 'K' : String(resto);
  return v.slice(-1) === esperado;
}

// "207910856" → "20791085-6", como lo guarda el resto de la clinica
function rutConGuion(t) {
  const v = String(t || '').replace(/[^0-9kK]/gu, '').toUpperCase();
  if (v.length < 8 || v.length > 9) return String(t || '');
  return `${v.slice(0, -1)}-${v.slice(-1)}`;
}

// Un año de dos digitos: 02 es 2002, 95 es 1995
function anioCorto(n) {
  const actual = new Date().getUTCFullYear();
  const siglo = Math.floor(actual / 100) * 100;
  return n + siglo > actual ? n + siglo - 100 : n + siglo;
}

function fechaPlausible(a, m, d) {
  if (!a || !m || !d || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const f = new Date(Date.UTC(a, m - 1, d));
  if (f.getUTCFullYear() !== a || f.getUTCMonth() !== m - 1 || f.getUTCDate() !== d) return null;
  const hoy = Date.now();
  if (f.getTime() > hoy) return null;                                  // no puede nacer mañana
  if (f.getTime() < hoy - 115 * 365.25 * 86400000) return null;        // ni hace 115 años
  return `${a}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

// Busca una fecha de nacimiento en el texto, en cualquiera de las formas en que
// la escribe la gente. Devuelve { iso, desde, hasta } o null.
function buscarFecha(n) {
  const armar = (m, d, mes, a) => {
    const iso = fechaPlausible(a, mes, d);
    return iso ? { iso, desde: m.index, hasta: m.index + m[0].length } : null;
  };
  let m = /\b(\d{1,2})\s*[/\-.]\s*(\d{1,2})\s*[/\-.]\s*(\d{4})\b/u.exec(n);
  let r = m && armar(m, Number(m[1]), Number(m[2]), Number(m[3]));
  if (r) return r;

  // Dos digitos de año: solo con / o -, porque el punto se usa en los RUT
  m = /\b(\d{1,2})\s*[/\-]\s*(\d{1,2})\s*[/\-]\s*(\d{2})\b/u.exec(n);
  r = m && armar(m, Number(m[1]), Number(m[2]), anioCorto(Number(m[3])));
  if (r) return r;

  // "30 de enero de 2002", "30 enero 2002", "treinta de enero del 2002"
  const dias = Object.keys(DIA_PALABRA).join('|');
  const meses = Object.keys(MESES).join('|');
  const re = new RegExp(
    `\\b(\\d{1,2}|${dias})\\s+(?:de\\s+|del\\s+)?(${meses})` +
    `(?:\\s+(?:de\\s+|del\\s+|año\\s+)?(\\d{4}|\\d{2}))?\\b`, 'u');
  m = re.exec(n);
  if (m) {
    const d = /^\d+$/u.test(m[1]) ? Number(m[1]) : DIA_PALABRA[m[1]];
    const a = m[3] ? (m[3].length === 4 ? Number(m[3]) : anioCorto(Number(m[3]))) : null;
    if (a) { r = armar(m, d, MESES[m[2]], a); if (r) return r; }
  }
  return null;
}

/**
 * Saca de un mensaje los cuatro datos que pide la clinica para abrir ficha.
 * Lee el RUT con o sin guion y la fecha escrita de cualquier forma.
 * Nunca inventa: lo que no encuentra queda en null y se vuelve a pedir.
 */
function extraerDatos(texto) {
  const t = String(texto || '');
  // "treinta y uno de enero" → "treintaiuno de enero", para leerlo de una.
  // El reemplazo conserva el largo para no descuadrar las posiciones.
  const n = normalizar(t).replace(/treinta\s+y\s+uno/gu,
    (x) => ('treintaiuno' + ' '.repeat(Math.max(0, x.length - 11))).slice(0, x.length));
  const base = n.length === t.length ? t : n;          // si cuadra, se usa el original (con tildes)
  if (n.length !== t.length) {
    // Texto con caracteres descompuestos: se trabaja sobre el normalizado.
    // El nombre pierde las tildes, pero no se descuadra ningun dato.
  }
  const marca = new Array(base.length).fill(false);
  const tapar = (a, b) => { for (let i = a; i < b && i < marca.length; i++) marca[i] = true; };

  const emailM = /[^\s,;]+@[^\s,;]+\.[^\s,;]+/u.exec(n);
  const email = emailM ? base.slice(emailM.index, emailM.index + emailM[0].length) : null;
  if (emailM) tapar(emailM.index, emailM.index + emailM[0].length);

  // La fecha va ANTES del RUT: un "30-01-2002" no se puede leer como RUT
  const f = buscarFecha(n);
  if (f) tapar(f.desde, f.hasta);

  // RUT con o sin guion, con o sin puntos. Se prefiere el que cuadre con su
  // digito verificador; si ninguno cuadra, se toma el primero para poder
  // decirle al paciente que lo revise.
  const candidatos = [];
  const reRut = /\b\d{1,2}[.\s]?\d{3}[.\s]?\d{3}\s*[-–]?\s*[0-9kK]\b/gu;
  for (let m = reRut.exec(n); m; m = reRut.exec(n)) {
    if (marca[m.index]) continue;                     // ya es parte del correo o la fecha
    candidatos.push({ txt: m[0], desde: m.index, hasta: m.index + m[0].length });
  }
  const elegido = candidatos.find((c) => rutValido(c.txt)) || candidatos[0] || null;
  const rut = elegido ? rutConGuion(elegido.txt) : null;
  if (elegido) tapar(elegido.desde, elegido.hasta);

  // El nombre es lo que queda
  let resto = '';
  for (let i = 0; i < base.length; i++) resto += marca[i] ? ' ' : base[i];
  resto = resto.replace(/[,;.:()]+/gu, ' ').replace(/\s+/gu, ' ').trim();
  // Si está preguntando, lo que queda no es su nombre
  const preguntando = /[?¿]/u.test(t);
  const partes = preguntando ? [] : resto.split(' ')
    .filter((x) => /^[a-záéíóúüñ'-]{3,}$/iu.test(x))
    .filter((x) => !PALABRAS_NO_NOMBRE.has(normalizar(x)));
  const nombre = partes.length ? partes[0] : null;
  const apellido = partes.length > 1 ? partes.slice(1).join(' ') : null;

  const datos = { nombre, apellido, rut, fecha_nacimiento: f ? f.iso : null, email };
  return { ...datos, faltan: loQueFalta(datos) };
}

// Palabras que la gente escribe alrededor de sus datos y que no son su nombre
const PALABRAS_NO_NOMBRE = new Set([
  'soy', 'mi', 'me', 'llamo', 'nombre', 'nombres', 'apellido', 'apellidos',
  'correo', 'mail', 'email', 'rut', 'run', 'carnet', 'cedula', 'run',
  'fecha', 'nacimiento', 'naci', 'nacio', 'edad', 'anos', 'años', 'año',
  'telefono', 'numero', 'celular',
  'que', 'por', 'para', 'con', 'sin', 'del', 'los', 'las', 'una', 'uno',
  'hola', 'buenas', 'buenos', 'dias', 'tardes', 'gracias', 'favor', 'porfa',
  'porfavor', 'disculpe', 'perdon', 'mire', 'oiga', 'listo', 'bueno', 'claro',
  'dije', 'dijo', 'digo', 'decir', 'dicho', 'mando', 'mande', 'manda', 'envio',
  'envie', 'ahi', 'eso', 'esa', 'ese', 'esta', 'este', 'esto', 'era', 'fue',
  'son', 'sera', 'seria', 'ser', 'esos', 'esas', 'aqui', 'alla', 'todo', 'toda',
  'don', 'dona', 'doña', 'señor', 'senor', 'señora', 'senora', 'srta',
  'ella', 'ello', 'ellos', 'usted', 'tengo', 'tiene', 'tenia', 'hace',
  'pero', 'tambien', 'ademas', 'entonces', 'igual', 'nada', 'nadie',
  // Preguntas y verbos con los que la gente responde cuando no entendió
  'como', 'cual', 'cuales', 'donde', 'cuando', 'quien', 'quienes', 'cuanto',
  'cuanta', 'porque', 'porqué', 'asi', 'ahora', 'despues', 'antes', 'luego',
  'entiendo', 'entiende', 'entender', 'sabe', 'saber', 'puedo', 'puede',
  'podria', 'quiero', 'queria', 'quisiera', 'necesito', 'necesita', 'ayuda',
  'ayudar', 'hablar', 'decir', 'saludos', 'atenta', 'atento', 'respuesta',
  'espero', 'esperando', 'mensaje', 'whatsapp', 'bot', 'hora', 'horas',
  'cita', 'citas', 'agendar', 'anular', 'cambiar', 'confirmar', 'dentista',
  'doctor', 'doctora', 'clinica', 'dignidad', 'recepcion', 'muchas', 'mucho',
  'alguien', 'alguno', 'alguna', 'nadie', 'otro', 'otra', 'otros', 'otras',
  'todos', 'todas', 'ustedes', 'nosotros', 'gente', 'persona', 'humano',
  'secretaria', 'tengan', 'tienen', 'hay', 'queda', 'quedan', 'sale', 'cuesta',
]);

// ¿Esto parece el nombre de una persona? Se usa en "¿para quién es?": si el
// paciente escribe un nombre que no está entre las fichas del número, no es
// que no se le haya entendido — es que esa persona no tiene ficha ahí.
function pareceNombreDePersona(texto) {
  const t = normalizar(texto).replace(/[^a-zñ\s]/gu, ' ').replace(/\s+/gu, ' ').trim();
  if (!t) return false;
  const partes = t.split(' ');
  if (partes.length < 1 || partes.length > 4) return false;
  return partes.every((w) => w.length >= 3 && !PALABRAS_NO_NOMBRE.has(w));
}

/**
 * El RUT que el paciente escribió en medio de una frase, o null.
 *
 * No basta con que el dígito verificador calce: un celular chileno tiene los
 * mismos 9 dígitos, y varios pasan la validación por azar — el 944117180 de
 * una paciente real, sin ir más lejos. Así que además se exige que el mensaje
 * diga "rut" (o run, carnet, cédula), o que venga escrito con guion o puntos.
 */
function rutDelTexto(texto) {
  const t = String(texto || '');
  const { rut } = extraerDatos(t);
  if (!rut || !rutValido(rut)) return null;
  const loNombra = /\b(rut|run|carnet|cedula|cédula)\b/iu.test(t);
  const formateado = /\d[.\s-]\s*\d{3}[.\s-]?\d{3}\s*-\s*[\dkK]|\d{7,8}\s*-\s*[\dkK]/u.test(t);
  return loNombra || formateado ? rut : null;
}

function loQueFalta(d) {
  const faltan = [];
  if (!d.nombre || !d.apellido) faltan.push('su nombre y apellido');
  if (!d.rut) faltan.push('su RUT');
  if (!d.fecha_nacimiento) faltan.push('su fecha de nacimiento');
  if (!d.email) faltan.push('un correo');
  return faltan;
}

// Palabras que indican dolor o urgencia. Lista fija, sin IA: si aparece alguna,
// el paciente va directo a una persona en vez de dar vueltas en el menú.
const PALABRAS_URGENCIA = [
  'duele', 'dolor', 'adolorid', 'hinchad', 'inflamad', 'inflamacion', 'hinchazon',
  'sangra', 'sangrado', 'sangre', 'pus', 'absceso', 'flemon', 'infectad', 'infeccion',
  'urgencia', 'urgente', 'emergencia', 'se me cayo el diente',
  'quebr', 'rompi', 'fractur', 'partio', 'parti un diente', 'astill', 'trizad',
  'se me salio la tapadura', 'se me salio la corona', 'se me solto',
  'golpe', 'accidente', 'fiebre', 'no puedo comer', 'no puedo dormir', 'no aguanto',
];

const PALABRAS_HUMANO = [
  'hablar con alguien', 'hablar con una persona', 'una persona', 'un humano',
  'recepcion', 'recepción', 'secretaria', 'reclamo', 'reclamar', 'queja',
];

function normalizar(t) {
  return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

// Horario de la clínica, en hora de Chile: L-V 8:30-19:30, sáb 8:30-18:00
function enHorario() {
  const f = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Santiago', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(new Date());
  const g = (t) => f.find((x) => x.type === t)?.value;
  const dia = g('weekday');
  const min = Number(g('hour')) * 60 + Number(g('minute'));
  if (dia === 'Sun') return false;
  if (dia === 'Sat') return min >= 510 && min < 1080;      // 8:30 a 18:00
  return min >= 510 && min < 1170;                          // 8:30 a 19:30
}

// "gracias", "ok listo", "ya muchas gracias": cierra la conversacion, no es una
// opcion mal escrita. No gasta nada: se resuelve aqui, sin IA.
function esDespedida(texto) {
  const t = normalizar(texto).replace(/[\s!¡.,:;)(]+$/u, '').trim();
  if (t.length > 40) return false;
  return /^(muchas |muchisimas |mil )?gracias$/u.test(t)
      || /^(ok|oka|okey|ya|dale|listo|bueno|perfecto|genial|excelente|bien)([\s,]+(gracias|muchas gracias|listo|ok))?$/u.test(t)
      || /^(gracias|ok|ya|listo|dale)[\s,]+(gracias|ok|ya|listo|igualmente|chao|adios|bye|hasta luego|buenas noches|buen dia)$/u.test(t)
      || /^(chao|adios|adiós|bye|hasta luego|nos vemos|buenas noches)$/u.test(t);
}

// Horario de atencion por dia de la semana, en minutos desde medianoche.
// Domingo cerrado. Si cambia el horario de la clinica, se cambia aqui.
const HORARIO_SEMANA = {
  1: [510, 1170], 2: [510, 1170], 3: [510, 1170], 4: [510, 1170], 5: [510, 1170],
  6: [510, 1080],
  0: null,
};
const DIAS_ES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const DIA_NUM = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

function partesChile(d) {
  const p = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Santiago', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(d);
  const g = (t) => p.find((x) => x.type === t)?.value;
  return { dia: DIA_NUM[g('weekday')], min: Number(g('hour')) * 60 + Number(g('minute')) };
}

// Fecha de hoy en Chile, en YYYY-MM-DD
function hoyChile(dias = 0) {
  const f = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Santiago', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date(Date.now() + dias * 86400000));
  return f;
}

// Día de la semana en Chile: 0 domingo … 6 sábado
function diaSemanaChile(dias = 0) {
  const n = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  const d = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Santiago', weekday: 'short',
  }).format(new Date(Date.now() + dias * 86400000));
  return n[d];
}

const DIAS_NUM = {
  domingo: 0, lunes: 1, martes: 2, miercoles: 3, miércoles: 3,
  jueves: 4, viernes: 5, sabado: 6, sábado: 6,
};

// "desde el 21", "el 12": arranca la búsqueda en ese día del mes
function ventanaDeDiaDelMes(n) {
  const dia = Number(n);
  if (!Number.isInteger(dia) || dia < 1 || dia > 31) return null;

  const [a, m, d] = hoyChile(0).split('-').map(Number);
  let anio = a, mes = m;
  if (dia < d) { mes += 1; if (mes > 12) { mes = 1; anio += 1; } }
  const ultimo = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  if (dia > ultimo) return null;

  return {
    desde: `${anio}-${String(mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`,
    dias: 60,
  };
}

// "hoy" | "mañana" | "esta semana" | "proxima semana" | un día de la semana
// → desde cuándo buscar y cuántos días abarcar
function ventanaDe(cuando) {
  if (!cuando) return null;
  const c = normalizar(cuando);

  if (c === 'hoy') return { desde: hoyChile(0), dias: 0 };
  if (c === 'manana') return { desde: hoyChile(1), dias: 0 };
  if (c === 'esta semana') return { desde: hoyChile(0), dias: 6 };

  if (c === 'proxima semana') {
    // Desde el lunes que viene, toda esa semana
    const hastaLunes = (8 - diaSemanaChile(0)) % 7 || 7;
    return { desde: hoyChile(hastaLunes), dias: 5 };
  }

  const objetivo = DIAS_NUM[c];
  if (objetivo === undefined) return null;
  // El próximo de ese día; si es hoy, se entiende el de la semana que viene
  let faltan = (objetivo - diaSemanaChile(0) + 7) % 7;
  if (faltan === 0) faltan = 7;
  return { desde: hoyChile(faltan), dias: 0, etiqueta: c };
}

function hhmm(min) {
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
}

/**
 * Cuando vuelve a haber alguien. Nunca dice "mañana" si mañana esta cerrado:
 * un sabado a las 23:00 responde "el lunes", no "mañana".
 * Devuelve null si la clinica esta abierta ahora.
 */
function proximaApertura(ahora = new Date()) {
  for (let i = 0; i <= 8; i++) {
    const d = new Date(ahora.getTime() + i * 86400000);
    const { dia, min } = partesChile(d);
    const h = HORARIO_SEMANA[dia];
    if (!h) continue;                                  // domingo
    if (i === 0) {
      if (min < h[0]) return { cuando: 'hoy', hora: hhmm(h[0]) };   // abre mas tarde
      if (min < h[1]) return null;                                  // abierto ahora
      continue;                                                     // ya cerro
    }
    return { cuando: i === 1 ? 'mañana' : `el ${DIAS_ES[dia]}`, hora: hhmm(h[0]) };
  }
  return null;
}

// "hoy a partir de las 08:30" / "el lunes a partir de las 08:30"
function cuandoRespondemos() {
  const a = proximaApertura();
  return a ? `${a.cuando} a partir de las ${a.hora}` : 'en un rato';
}

// Respuestas a un recordatorio de cita. Solo se usan si de verdad hay un
// recordatorio enviado esperando respuesta; si no, no significan nada.
function limpiarParaIntencion(texto) {
  return normalizar(texto).replace(/[^a-z0-9ñ\s]/gu, ' ').replace(/\s+/g, ' ').trim();
}

function esConfirmacion(texto) {
  const t = limpiarParaIntencion(texto);
  if (!t || t.length > 70) return false;
  if (/\bno\b/u.test(t)) return false;                       // "no puedo", "no confirmo"
  // "por favor llamar para confirmar" es un pedido, no una confirmacion
  if (/\bllam(ar|en|e|eme|enme|ada|ame)\b/u.test(t)) return false;
  // Un "ok" suelto solo cuenta como confirmación porque esto se consulta
  // únicamente cuando hay un recordatorio esperando respuesta.
  if (/^(ok|okey|oka|ya|yaa+|listo|dale|bueno|perfecto|dale gracias|ok gracias)$/u.test(t)) return true;
  return /\b(confirmo|confirmada|confirmado|confirmar|confirmando)\b/u.test(t)
      || /^(si+|sip|sipo|claro|obvio|por supuesto)( po| pos| gracias| señorita| doctor| doctora)?$/u.test(t)
      || /^(si+|claro)?\s*(ahi|alli|alla)\s*(estare|estoy|voy|nos vemos)\b/u.test(t)
      || /^(si+\s+)?(asistire|ire|voy a ir|voy|estare)\b/u.test(t);
}

function esNegativa(texto) {
  const t = limpiarParaIntencion(texto);
  if (!t || t.length > 70) return false;
  return /^no$/u.test(t)
      || /\bno\s+(puedo|podre|voy|ire|asistire|alcanzo|llego|voy a poder|podria)\b/u.test(t)
      || /^(no|nop|negativo)\b.*\b(ir|asistir|poder|llegar)\b/u.test(t);
}

// "la primera", "el segundo", "la ultima": ordinales como numero de opcion.
// Estos NO se confunden con nada: nadie dice "la segunda" para decir una hora.
const ORDINALES = {
  primera: 1, primero: 1, primer: 1, primeraa: 1,
  segunda: 2, segundo: 2,
  tercera: 3, tercero: 3, tercer: 3,
  cuarta: 4, cuarto: 4,
  quinta: 5, quinto: 5,
  sexta: 6, sexto: 6,
  septima: 7, septimo: 7, setima: 7, setimo: 7,
  octava: 8, octavo: 8,
  novena: 9, noveno: 9,
  decima: 10, decimo: 10,
};

// Los numeros en palabra SI se confunden con horas ("a las dos", "la una"),
// así que solo valen cuando el mensaje es exactamente eso y nada mas.
const CARDINALES = {
  dos: 2, tres: 3, cuatro: 4, cinco: 5,
  seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10,
};

// "las dos", "a las tres": numero en palabra que en realidad es una hora
function pareceHoraEnPalabra(t) {
  return /\blas?\s+(una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce)\b/u.test(t);
}

// "1ra", "2do", "3ro", "2°": como lo escribe la gente en el teléfono
function ordinalAbreviado(w) {
  const m = /^(\d{1,2})(ra|ro|da|do|ta|to|ma|mo|va|vo|era|ero|º|°|\.)$/u.exec(w);
  return m ? Number(m[1]) : null;
}

// Palabras que no cambian lo que el paciente quiso decir. Sirven para leer
// "con la segunda", "dame el tercero gracias", "la ultima opcion porfa".
// OJO: aquí NO van palabras que signifiquen algo por su cuenta ("semana",
// "martes", "mañana", "tarde"); si aparecen, el paciente está diciendo otra
// cosa y hay que dejar que lo resuelva el emparejamiento normal.
const RELLENO_OPCION = new Set([
  'la', 'el', 'lo', 'los', 'las', 'un', 'unos', 'unas',
  'con', 'para', 'por', 'favor', 'porfavor', 'porfa', 'porfis', 'porfi',
  'plis', 'pliss', 'please', 'ahi', 'ahi',
  'quiero', 'queria', 'quisiera', 'deseo', 'necesito', 'ocupo',
  'dame', 'deme', 'demela', 'demelo', 'pongame', 'anoteme', 'agendeme',
  'sirve', 'serviria', 'sea', 'seria', 'fuera', 'vale', 'valdria', 'puede',
  'elijo', 'elija', 'escojo', 'escoja', 'tomo', 'tome', 'prefiero',
  'preferiria', 'mejor', 'esa', 'ese', 'esta', 'este', 'esas', 'esos',
  'aquella', 'aquel', 'aquellas', 'aquellos',
  'opcion', 'opciones', 'alternativa', 'alternativas', 'numero', 'nro',
  'ok', 'oka', 'okey', 'ya', 'listo', 'bueno', 'gracias', 'si', 'sip', 'dale',
  'doctor', 'doctora', 'dentista', 'profesional', 'especialista',
  'me', 'mi', 'que', 'de', 'del', 'al', 'y', 'pues', 'entonces', 'le', 'se',
  'hora', 'horas', 'horario', 'fecha', 'fechas', 'dia', 'cita', 'cupo',
]);

// Al comparar una frase de servicio ("cualquiera", "ver mas fechas") estas
// palabras se ignoran. Es una lista CORTA a proposito: la comparacion es por
// frase completa, no por palabras sueltas, porque si no "cual me recomienda"
// terminaba calzando con "cualquiera".
const RELLENO_FRASE = new Set([
  'por', 'favor', 'porfavor', 'porfa', 'porfis', 'porfi', 'plis', 'pliss',
  'please', 'gracias', 'ok', 'oka', 'okey', 'ya', 'listo', 'bueno', 'mejor',
  'si', 'sip', 'dale', 'quiero', 'queria', 'quisiera', 'necesito', 'deseo',
  'dame', 'deme', 'me', 'mi', 'pues', 'entonces', 'porfavor',
]);

function clave(tokens) {
  return tokens.filter((w) => !RELLENO_FRASE.has(w)).sort().join(' ');
}

// ¿Lo que escribio es una de las opciones que no van numeradas?
// Se compara la FRASE COMPLETA, no palabra por palabra.
function extraPorTexto(tokens, extras) {
  const k = clave(tokens);
  if (!k) return null;
  const pegan = new Set();
  for (const x of extras) {
    for (const frase of (x.frases || [])) {
      const f = clave(enPedazos(normalizar(frase)));
      if (!f) continue;
      if (f === k || (k.length >= 8 && distancia(f, k, 2) <= 2)) { pegan.add(x.n); break; }
    }
  }
  return pegan.size === 1 ? [...pegan][0] : null;
}

// Numeros en palabra, para leer "a las dos y media"
const NUM_PALABRA = {
  una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6,
  siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12,
};

// La clinica atiende de 8:30 a 19:30. Sirve para desambiguar: si pide "las 2",
// las 2 de la madrugada no existen, así que son las 14:00 y no hay que preguntar.
const ABIERTO_DESDE = 8 * 60;
const ABIERTO_HASTA = 20 * 60;

/**
 * Lee una hora del reloj en lo que escribio el paciente y devuelve los minutos
 * desde medianoche que podria haber querido decir, ya filtrados al horario de
 * la clinica. Devuelve [] si no hay ninguna hora en el texto.
 *   "10:30" → [630]        "a las 2" → [840]      "dos de la tarde" → [840]
 *   "9" → [540]            "4 y media" → [990]    "a las 23" → []
 */
function horasPedidas(crudo) {
  const t = String(crudo || '').replace(/\s+/gu, ' ').trim();
  if (!t || t.length > 60) return [];

  let tarde = null;
  if (/\b(tarde|noche)\b/u.test(t) || /\bpm\b/u.test(t)) tarde = true;
  if (/\b(de|en|por|a)\s+la\s+manana\b/u.test(t) || /\bam\b/u.test(t)
      || /\btempranito?\b/u.test(t)) tarde = false;

  let h = null;
  let m = 0;
  let mm = /(\d{1,2})\s*[:.]\s*(\d{2})/u.exec(t);
  if (mm) { h = Number(mm[1]); m = Number(mm[2]); }
  // "a las 12 15": los minutos separados con un espacio, sin los dos puntos.
  // Se exigen dos digitos y que sean minutos posibles, para no leer "7 8"
  // (dos numeros de opcion) como una hora.
  if (h === null && (mm = /\b([01]?\d|2[0-3])\s+([0-5]\d)\b/u.exec(t))) {
    h = Number(mm[1]); m = Number(mm[2]);
  }
  // "1215", "0900": pegado, como sale del reloj
  if (h === null && (mm = /\b([01]?\d|2[0-3])([0-5]\d)\b/u.exec(t)) && mm[0].length === 4) {
    h = Number(mm[1]); m = Number(mm[2]);
  }
  if (h === null && (mm = /\b(\d{1,2})\s*(?:hrs?|horas?)\b/u.exec(t))) { h = Number(mm[1]); }
  if (h === null && (mm = /\b(?:a\s+)?las?\s+(\d{1,2})\b/u.exec(t))) { h = Number(mm[1]); }
  if (h === null && (mm = /\b(?:a\s+)?las?\s+([a-zñ]+)\b/u.exec(t))
      && Object.prototype.hasOwnProperty.call(NUM_PALABRA, mm[1])) { h = NUM_PALABRA[mm[1]]; }
  if (h === null && (mm = /\b(\d{1,2})\s*(?:am|pm)\b/u.exec(t))) { h = Number(mm[1]); }
  if (h === null && (mm = /^(\d{1,2})$/u.exec(t))) { h = Number(mm[1]); }
  if (h === null) return [];

  if (/\by\s+media\b/u.test(t)) m = 30;
  if (/\by\s+cuarto\b/u.test(t)) m = 15;
  if (h > 23 || m > 59) return [];

  const cand = new Set();
  if (tarde === true) cand.add(((h % 12) + 12) * 60 + m);
  else if (tarde === false) cand.add((h === 12 ? 12 : h % 12) * 60 + m);
  else {
    cand.add(h * 60 + m);
    if (h >= 1 && h <= 11) cand.add((h + 12) * 60 + m);
  }
  return [...cand].filter((x) => x >= ABIERTO_DESDE && x < ABIERTO_HASTA);
}

// La hora que pidio, contra las horas que tiene en pantalla. Si calza con dos
// (pidio "las 10" y hay 10:00 y 10:30) no se adivina.
function opcionPorHora(texto, etiquetas) {
  const pedidas = horasPedidas(normalizar(texto));
  if (!pedidas.length) return null;
  const pegan = [];
  (etiquetas || []).forEach((e, i) => {
    const mm = /(\d{1,2})\s*:\s*(\d{2})/u.exec(String(e));
    if (!mm) return;
    if (pedidas.includes(Number(mm[1]) * 60 + Number(mm[2]))) pegan.push(i + 1);
  });
  return pegan.length === 1 ? pegan[0] : null;
}

// Marcas de hora: si aparecen, un numero suelto es una HORA y no una opcion.
// "a las 2" no es la opcion 2.
function pareceHora(t) {
  return /\d\s*[:.]\s*\d/u.test(t)
      || /\b(hrs?|horas?|hs|am|pm)\b/u.test(t)
      || /\blas\s+\d/u.test(t)
      || /\ba\s+las?\s+\d/u.test(t)
      || /\bde\s+la\s+(manana|tarde|noche)\b/u.test(t)
      || /\b(mediodia|medio dia)\b/u.test(t);
}

function enPedazos(t) {
  return normalizar(t).replace(/[^a-z0-9ñ]+/gu, ' ').trim().split(' ').filter(Boolean);
}

// Distancia de edicion con corte: para aceptar "moira" por "moyra"
function distancia(a, b, tope) {
  if (Math.abs(a.length - b.length) > tope) return tope + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const fila = [i];
    let mejor = i;
    for (let j = 1; j <= b.length; j++) {
      fila[j] = Math.min(
        prev[j] + 1,
        fila[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
      if (fila[j] < mejor) mejor = fila[j];
    }
    if (mejor > tope) return tope + 1;
    prev = fila;
  }
  return prev[b.length];
}

// ¿Esta palabra del paciente aparece en la etiqueta?
//   2 = calza exacto o por prefijo
//   1 = calza con un par de letras cambiadas ("moira" por "moyra")
//   0 = no calza
// La diferencia importa: "ortodoncia" y "endodoncia" se parecen a dos letras,
// así que lo exacto tiene que ganarle siempre a lo aproximado.
function palabraCalza(w, pedazos) {
  if (pedazos.includes(w)) return 2;
  if (/^\d+$/.test(w)) return 0;                      // los números van exactos
  // Ojo: la etiqueta puede traer palabras de una letra ("Evaluación o consulta"),
  // y sin exigirles largo, "ortodoncia" calzaría con esa "o".
  if (w.length >= 4 && pedazos.some((p) => p.length >= 4 && (p.startsWith(w) || w.startsWith(p)))) {
    return 2;
  }
  const tope = w.length >= 7 ? 2 : w.length >= 4 ? 1 : 0;
  if (!tope) return 0;
  return pedazos.some((p) => distancia(p, w, tope) <= tope) ? 1 : 0;
}

/**
 * Resuelve lo que escribio el paciente contra la lista que tiene en pantalla,
 * sin gastar una llamada a la IA. Devuelve el numero de opcion o null.
 *   "la primera" → 1    "moira" → 4    "miercoles 9" → 1    "17:30" → 1
 * Gana la opcion que calce con mas palabras. Si hay empate, no se adivina.
 */
// Un ordinal solo, con palabras de relleno alrededor:
// "la segunda", "con el tercero", "la ultima opcion porfa"
function ordinalEnTokens(tokens, total) {
  let n = null;
  let cuantos = 0;
  let sobra = false;
  for (const w of tokens) {
    let v = Object.prototype.hasOwnProperty.call(ORDINALES, w) ? ORDINALES[w] : ordinalAbreviado(w);
    if (v == null) {
      if (/^(ultima|ultimo|ultimas|ultimos)$/u.test(w)) v = total;
      else if (/^(penultima|penultimo)$/u.test(w)) v = total - 1;
      else if (/^(antepenultima|antepenultimo)$/u.test(w)) v = total - 2;
    }
    if (v != null) { cuantos += 1; n = v; continue; }
    // Dijo algo mas que un ordinal: "el segundo martes", "la segunda semana".
    if (!RELLENO_OPCION.has(w)) sobra = true;
  }
  // "la primera o la segunda": nombro dos. No se adivina y no se sigue probando.
  if (cuantos > 1) return 'ambiguo';
  if (cuantos !== 1 || n == null || sobra) return null;
  return n >= 1 && n <= total ? n : null;
}

/**
 * Resuelve lo que escribio el paciente contra la lista que tiene en pantalla,
 * sin gastar una llamada a la IA. Devuelve el numero de opcion o null.
 *   "la primera" → 1    "con la segunda" → 2    "moira" → 4
 *   "miercoles 9" → 1   "17:30" → 1             "cualquiera" → 9
 * Gana la opcion que calce con mas palabras. Si hay empate, no se adivina.
 *
 * etiquetas: lo que se le mostro numerado, en orden (posicion = numero).
 * extras:    las opciones de servicio que no van en la lista numerada,
 *            como "8 · Ver mas fechas", en forma [{ n, frases: [...] }].
 * esHora:    si la lista son horas del reloj, para no confundir "las dos".
 */
function opcionPorTexto(texto, etiquetas, extras = [], esHora = false) {
  const lista = Array.isArray(etiquetas) ? etiquetas : [];
  const sueltas = Array.isArray(extras) ? extras : [];
  if (!lista.length && !sueltas.length) return null;

  const crudo = normalizar(texto);
  if (/(?<!\d)[-−–—]\s*\d/u.test(String(texto || ''))) return null;
  const t = crudo.replace(/[^a-z0-9ñ\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (!t || t.length > 70) return null;

  const tokens = enPedazos(t);
  if (!tokens.length) return null;

  // ── 1. ordinales ──
  if (lista.length) {
    const n = ordinalEnTokens(tokens, lista.length);
    if (n === 'ambiguo') return null;
    if (n) return n;
  }

  // ── 2. un numero con relleno alrededor: "con la 2", "la opcion 3 porfa" ──
  // Si huele a hora ("a las 2", "10:30") no se toca: ahi el numero es una hora.
  if (lista.length && !pareceHora(crudo)) {
    const digitos = tokens.filter((w) => /^\d{1,2}$/u.test(w));
    const resto = tokens.filter((w) => !/^\d{1,2}$/u.test(w));
    if (digitos.length === 1 && resto.every((w) => RELLENO_OPCION.has(w))) {
      const n = Number(digitos[0]);
      if (n >= 1 && n <= lista.length) return n;
    }
  }

  // ── 3. numeros en palabra: "dos", "la tres" ──
  if (lista.length && tokens.length <= 3 && !(esHora && pareceHoraEnPalabra(crudo))) {
    const fuera = tokens.filter((w) => !RELLENO_OPCION.has(w));
    if (fuera.length === 1 && Object.prototype.hasOwnProperty.call(CARDINALES, fuera[0])) {
      const n = CARDINALES[fuera[0]];
      if (n >= 1 && n <= lista.length) return n;
    }
  }

  // ── 4. si la lista son horas, leer la hora del reloj que pidio ──
  // "9:00" calzaria por palabras con cualquier etiqueta que tenga ":00".
  if (esHora && lista.length && horasPedidas(crudo).length) {
    // Pidio una hora concreta: o calza, o no se sigue probando. Si se siguiera,
    // "las 10" calzaria por palabras con las 10:30 y se agendaria otra hora.
    return opcionPorHora(texto, lista) || null;
  }

  // ── 5. emparejar contra lo que tiene en pantalla ──
  // Esto va ANTES de las frases de servicio: si nombro a alguien de la lista,
  // eso manda. "cualquiera" no le puede ganar a "la dra moyra".
  const palabras = [...new Set(tokens.filter((w) => w.length >= 4 || /^\d+$/u.test(w)))];
  if (lista.length && palabras.length) {
    // Lo exacto pesa 100 y lo aproximado 1: una sola coincidencia exacta le
    // gana a cualquier cantidad de parecidos.
    const puntajes = lista.map((e) => {
      const pedazos = enPedazos(String(e));
      return palabras.reduce((suma, w) => {
        const p = palabraCalza(w, pedazos);
        return suma + (p === 2 ? 100 : p);
      }, 0);
    });
    const mejor = Math.max(...puntajes);
    if (mejor > 0 && puntajes.filter((x) => x === mejor).length === 1) {
      return puntajes.indexOf(mejor) + 1;
    }
  }

  // ── 6. las opciones que no van numeradas: "cualquiera", "ver mas fechas" ──
  if (sueltas.length) {
    const n = extraPorTexto(tokens, sueltas);
    if (n !== null) return n;
  }

  return null;
}

// "si" y "no" a secas, para los pasos que preguntan exactamente eso
function respuestaSiNo(texto) {
  const t = normalizar(texto).replace(/[^a-z0-9ñ\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (/^(si+|sip|claro|obvio|dale|ya|ok|confirmo|por supuesto|asi es|correcto)$/u.test(t)) return 'si';
  if (/^(no+|nop|negativo|mejor no|no gracias|dejela|dejarla)$/u.test(t)) return 'no';
  return null;
}

function esUrgencia(texto) {
  const t = normalizar(texto);
  return PALABRAS_URGENCIA.some((p) => t.includes(p));
}

// El paciente está en la puerta o viene en camino: recepción tiene que verlo ya
const PALABRAS_LLEGANDO = [
  'atrasad', 'vamos llegando', 'estoy llegando', 'voy llegando', 'estoy afuera',
  'estoy en la puerta', 'ya llegue', 'llegue tarde', 'voy en camino',
  'me atrase', 'nos atrasamos', 'alcanzo a llegar',
];

function vieneLlegando(texto) {
  const t = normalizar(texto);
  return PALABRAS_LLEGANDO.some((p) => t.includes(p));
}

// Servicios que la clinica puede tener pero que el bot NO agenda. Si los pide,
// se deriva aunque el clasificador diga otra cosa: mas vale que lo vea una
// persona a que le ofrezcan hora con un dentista.
//
// Ojo: aqui NO van radiografia ni panoramica. Esas palabras aparecen tambien en
// conversaciones dentales normales ("ya tengo mi radiografia"), asi que esas las
// decide el clasificador, que lee la frase entera.
const SERVICIOS_QUE_NO_AGENDA = [
  'matrona', 'matron ', 'kinesiolog', 'nutricionist', 'psicolog', 'psiquiatr',
  'ecografia', 'papanicolau', 'examen de sangre', 'examenes de sangre',
  'medicina general', 'medico general', 'pediatra', 'ginecolog',
];

function pideOtroServicio(texto) {
  const t = normalizar(texto) + ' ';
  return SERVICIOS_QUE_NO_AGENDA.some((p) => t.includes(p));
}

// Preguntas por plata. OJO: nada de "cuanto" a secas, porque "cuanto demora",
// "cuanto dura" y "cuanto se demoran en responder" NO son preguntas de precio.
const PALABRAS_PRECIO = [
  'precio', 'precios', 'valor de', 'valores', 'el valor', 'los valor',
  'costo', 'costos', 'cuesta', 'cuestan', 'sale la', 'sale el', 'salen los',
  'a cuanto', 'en cuanto sale', 'cuanto sale', 'cuanto vale', 'cuanto valen',
  'cuanto cuesta', 'cuanto cuestan', 'cuanto cobran', 'cobran por',
  'tarifa', 'arancel', 'presupuesto', 'cuanto seria', 'cuanto me saldria',
  'es caro', 'mas barato', 'economico',
];

function pidePrecio(texto) {
  const t = normalizar(texto);
  return PALABRAS_PRECIO.some((pa) => t.includes(pa));
}

function pideHumano(texto) {
  const t = normalizar(texto);
  return PALABRAS_HUMANO.some((p) => t.includes(p));
}

// ───────────────────────────── el flujo ──────────────────────────────────────

// Lo que el paciente tiene en pantalla en cada paso, para poder emparejar
// "moyra" o "la primera" sin preguntarle a la IA.
function etiquetasDelPaso(paso, datos) {
  // Lo que de verdad vio el paciente, tal como se le mostró
  if (Array.isArray(datos.etiquetas) && datos.etiquetas.length) return datos.etiquetas;
  switch (paso) {
    case 'esp': return datos.especialidades || [];
    case 'prof': return (datos.profesionales || []).map((p) => p.nombre);
    case 'dia':
    case 'cambiar_dia': return (datos.dias || []).map((d) => `${d.dia} ${d.fecha}`);
    case 'hora':
    case 'cambiar_hora': return (datos.horas || []).map((h) => `${h.hora} ${h.nombre || ''}`);
    case 'anular_cual':
    case 'cambiar_cual':
    case 'confirmar_cual': return (datos.citas || []).map((c) => etiquetaCita(c));
    case 'quien': return (datos.fichas || []).map((f) => f.nombre);
    case 'menu': return [
      'Agendar una hora nueva',
      'Anular una hora que ya tengo cancelar',
      'Cambiar mi hora a otro día mover',
      'Hablar con recepción una persona',
    ];
    case 'ya_tiene': return [
      'Cambiar la hora que ya tengo dejar solo la nueva',
      'Dejar las dos horas agendar además',
    ];
    case 'tipo': return ETIQUETAS_TIPO;
    case 'anular_confirmar': return ['Sí anúlela anular', 'No déjela dejarla'];
    case 'recordatorio_no': return ['Cambiarla a otro día mover', 'Anularla cancelar'];
    default: return [];
  }
}

// Las opciones de servicio que NO van en la lista numerada: "8 · Ver más
// fechas", "9 · Con el primero que tenga hora". Sin esto, el paciente que
// escribe "cualquiera" en vez de apretar 9 se queda sin respuesta.
const VOLVER_AL_MENU = {
  n: 0,
  // Ojo: "empezar de nuevo" no va aquí. En el menú calzaba de casualidad con
  // "Agendar una hora nueva" y abría el agendamiento en vez de volver.
  frases: ['volver al menu', 'volver', 'menu', 'atras', 'volver atras',
           'al menu', 'menu principal'],
};

// Lo que ve el paciente en el paso "primera vez o control"
const ETIQUETAS_TIPO = [
  'Es para revisarme algo nuevo evaluacion primera vez',
  'Es un control de mi tratamiento que ya tengo brackets',
];

function extrasDelPaso(paso, datos) {
  const extras = [VOLVER_AL_MENU];
  switch (paso) {
    case 'prof':
      extras.push({
        n: 9,
        frases: ['con el primero que tenga hora', 'cualquiera', 'cualquier doctor',
                 'cualquier doctora', 'cualquier dentista', 'cualquier profesional',
                 'el que sea', 'la que sea', 'el que usted diga', 'la que usted diga',
                 'no importa quien', 'no importa con quien', 'me da igual quien',
                 'me da igual', 'da igual', 'el que tenga antes', 'la que tenga antes',
                 'el que tenga hora antes', 'quien tenga antes', 'quien tenga hora',
                 'lo antes posible', 'el mas pronto', 'lo mas pronto',
                 'lo mas pronto posible', 'el primero que tenga', 'la primera que tenga',
                 'el primero que haya', 'cualquiera que tenga', 'cualquiera que tenga hora',
                 'cualquiera que tenga antes', 'cualquiera que atienda antes',
                 'el que atienda antes', 'con quien sea', 'con cualquiera'],
      });
      break;
    case 'dia':
    case 'cambiar_dia':
      extras.push({
        n: 8,
        frases: ['ver mas fechas', 'mas fechas', 'otras fechas', 'otra fecha',
                 'mas adelante', 'ver mas', 'siguientes fechas',
                 'ninguna de esas fechas', 'ninguno de esos dias', 'ninguna de esas',
                 'ninguno de esos', 'ninguno', 'ninguna', 'otro dia', 'otros dias',
                 'no me sirve ninguno', 'no me sirve ninguna', 'no me sirven',
                 'no puedo ninguno de esos dias'],
      });
      break;
    case 'hora':
    case 'cambiar_hora':
      // "ninguna de esas" depende de si quedan mas horas de ese mismo dia:
      // si quedan, se le muestran; si no, se vuelve a elegir el dia.
      if (datos.hay_mas) {
        extras.push({
          n: 7,
          frases: ['ver mas horas', 'mas horas', 'otras horas', 'otro horario',
                   'ninguna de esas horas', 'ninguna de esas', 'ninguna', 'ninguno',
                   'no me sirve ninguna', 'no me sirve ninguno', 'ver mas',
                   'mas temprano', 'mas tarde'],
        });
      }
      if (datos.del_dia) {
        extras.push({
          n: 8,
          frases: ['elegir otro dia', 'otro dia', 'otra fecha', 'cambiar el dia',
                   'otros dias', 'mejor otro dia'].concat(datos.hay_mas ? [] :
                  ['ninguna de esas horas', 'ninguna de esas', 'ninguna', 'ninguno',
                   'no me sirve ninguna', 'no me sirve ninguno']),
        });
      }
      break;
    case 'tipo':
      extras.push({
        n: 1,
        frases: ['primera vez', 'es primera vez', 'nunca he venido', 'nunca he ido',
                 'evaluacion', 'una evaluacion', 'es una evaluacion', 'revisarme',
                 'para revisarme', 'quiero que me revisen', 'es nuevo', 'algo nuevo',
                 'no tengo tratamiento', 'no estoy en tratamiento', 'consulta'],
      });
      extras.push({
        n: 2,
        frases: ['control', 'es un control', 'un control', 'mi control',
                 'control de mi tratamiento', 'control de brackets', 'control de bracket',
                 'control de ortodoncia', 'ya estoy en tratamiento', 'estoy en tratamiento',
                 'me estan tratando', 'ya me atienden', 'es de mi tratamiento',
                 'cambio de elastico', 'cambio de elasticos', 'ajuste de brackets'],
      });
      break;
    case 'quien':
      extras.push({
        n: 9,
        frases: ['ninguno', 'ninguna', 'ningun', 'ninguno de esos', 'ninguna de esas',
                 'no soy ninguno', 'otra persona', 'soy otra persona',
                 'no estoy en la lista'],
      });
      break;
    default:
      break;
  }
  return extras;
}

function crearMenu({ supabase, enviar, avisarRecepcion, avisarAuditoria, pausarBot, clasificar, cfg }) {
  // Si no se entrega un canal de auditoria, todo cae en el de recepcion
  const auditar = avisarAuditoria || avisarRecepcion;

  // Las escrituras NO se reintentan. Si bot_agendar falló en el camino de
  // vuelta, la hora puede haber quedado tomada igual, y repetir la llamada la
  // agendaría dos veces. Mejor fallar y que lo vea una persona.
  const NO_REINTENTAR = new Set([
    'bot_agendar', 'bot_cancelar', 'bot_reagendar', 'bot_cambiar_por_otra',
    'bot_confirmar_cita', 'bot_soltar_cita',
  ]);

  // Las lecturas se reintentan una vez: un parpadeo de red no tiene por qué
  // costarle la conversación al paciente. Sin esto, cualquier error de la base
  // terminaba en "tuve un problema técnico" y 45 minutos de pausa.
  const rpc = async (fn, args) => {
    const intentos = NO_REINTENTAR.has(fn) ? 1 : 2;
    let ultimo = null;
    for (let i = 0; i < intentos; i++) {
      if (i) await new Promise((listo) => setTimeout(listo, 400));
      try {
        const { data, error } = await supabase.rpc(fn, args);
        if (!error) return data;
        ultimo = new Error(`${fn}: ${error.message}`);
      } catch (e) {
        ultimo = new Error(`${fn}: ${e.message}`);
      }
      if (i + 1 < intentos) {
        console.error(`⚠️ ${fn} falló (${ultimo.message}), reintentando una vez`);
      }
    }
    throw ultimo;
  };

  // Deja constancia de lo que le pasa al bot. Si falla, no interrumpe nada:
  // un reporte es menos importante que atender al paciente.
  const anotar = (jid, tipo, detalle = null, texto = null) =>
    rpc('bot_registrar_evento', {
      p_phone: jid, p_tipo: tipo, p_detalle: detalle, p_texto: texto,
    }).catch((e) => console.error('⚠️ No se pudo anotar el evento:', e.message));

  // Cuánto se acuerda el bot de dónde iba una conversación. Los pacientes
  // escriben desde el trabajo y se demoran: una hora es más realista que media.
  const minutosFlujo = Number(cfg.minutosFlujo ?? 60);
  const leerFlujo = (jid, minutos = minutosFlujo) => rpc('bot_flujo_leer', { p_phone: jid, p_minutos: minutos });

  // Un aviso automático (No asistió, presupuesto...) se contesta cuando el
  // paciente puede, a veces al otro día. Los pasos del menú se olvidan a la
  // hora; el aviso dura más, para que su respuesta no caiga en el vacío.
  const MINUTOS_AVISO = 3 * 24 * 60;
  async function leer(jid) {
    const est = await leerFlujo(jid);
    if (est?.vencido && est.paso_anterior === 'aviso' && Number(est.minutos) <= MINUTOS_AVISO) {
      return leerFlujo(jid, MINUTOS_AVISO);
    }
    return est;
  }
  const guardar = (jid, paso, datos = {}, intentos = 0) =>
    rpc('bot_flujo_guardar', { p_phone: jid, p_paso: paso, p_datos: datos, p_intentos: intentos });
  const borrar = (jid) => rpc('bot_flujo_borrar', { p_phone: jid });

  async function derivar(sock, ctx, motivo, textoPaciente, urgente = false) {
    const { jid, telefono } = ctx;
    await borrar(jid);
    await pausarBot(jid, cfg.pausaHumanoMin);
    await enviar(sock, jid, enHorario()
      ? 'Déjeme ver eso con el equipo y le respondemos por aquí en un rato 😊'
      : `Le respondemos por aquí ${cuandoRespondemos()} 😊`);
    await avisarRecepcion(sock,
      `${urgente ? '🚨' : '📨'} ${motivo}\nWhatsApp: +${telefono || jid}` +
      (textoPaciente ? `\nEscribió: "${String(textoPaciente).slice(0, 300)}"` : ''));
    await anotar(jid, 'derivacion', motivo, textoPaciente);
    console.log(`🙋 Derivado (${motivo}): ${telefono || jid}`);
  }

  async function mostrarMenu(sock, ctx) {
    await guardar(ctx.jid, 'menu');
    await enviar(sock, ctx.jid, MENU_PRINCIPAL);
  }

  // ── avisos automáticos que manda recepción desde el número del bot ──
  //
  // index.js llama a esto cuando sale del número un aviso de AureoDent. Se
  // guarda de qué era el aviso, para entender la respuesta del paciente
  // ("sí, otra hora por favor") en vez de mostrarle el menú como si nada.
  async function registrarAviso(jid, tipo, texto) {
    await guardar(jid, 'aviso', {
      tipo,
      profesional_texto: tipo === 'inasistencia' ? profesionalDelAviso(texto) : null,
    });
  }

  // "No, gracias" / "después veo": no quiere hora ahora
  function rechazaAviso(texto) {
    const t = limpiarParaIntencion(texto);
    if (!t || t.length > 80) return false;
    return /^(no+|nop|no gracias|mejor no|negativo|ahora no|por ahora no|todavia no)\b/u.test(t)
        || /\b(despues (le|les|te)? ?(escribo|aviso|veo)|mas adelante|yo (le|les|te) aviso|yo (le|les|te) escribo|no por ahora)\b/u.test(t);
  }

  // "Sí", "si otra hora por favor", "quiero reagendar", "ya", "dale"
  function aceptaAviso(texto) {
    const t = limpiarParaIntencion(texto);
    if (!t || t.length > 120) return false;
    if (rechazaAviso(texto)) return false;
    if (respuestaSiNo(texto) === 'si' || esConfirmacion(texto)) return true;
    return /^(si+|sip|sipo|claro|ya|ok|okey|dale|bueno|perfecto|por favor|porfa|porfavor|de acuerdo|me parece|bueno ya)\b/u.test(t)
        || /\b(otra hora|nueva hora|una hora|reagend|agend|reprogram|cambiar la hora|buscar hora|busqu|me interesa|quiero)\w*/u.test(t);
  }

  // El aviso trae el nombre completo ("TAMARA BELEN GOMEZ HUENCHUAL"). Con el
  // nombre entero la base a veces no responde, porque un segundo nombre puede
  // calzar con el apellido de otra persona ("BELEN" con la Dra. Leal). Por eso,
  // si no sale con todo, se pregunta palabra por palabra y gana la persona que
  // calza con más palabras.
  async function profesionalPorNombreCompleto(nombre) {
    const entero = await rpc('bot_profesional_por_texto', { p_texto: nombre });
    if (entero?.profesional_user_id) return entero.profesional_user_id;
    const palabras = [...new Set(normalizar(nombre).split(/[^a-zñ]+/u).filter((w) => w.length >= 5))];
    const votos = new Map();
    for (const w of palabras) {
      const r = await rpc('bot_profesional_por_texto', { p_texto: w }).catch(() => null);
      if (r?.profesional_user_id) votos.set(r.profesional_user_id, (votos.get(r.profesional_user_id) || 0) + 1);
    }
    const orden = [...votos.entries()].sort((a, b) => b[1] - a[1]);
    if (orden.length && orden[0][1] >= 2 && (orden.length === 1 || orden[0][1] > orden[1][1])) return orden[0][0];
    return null;
  }

  // El paciente quiere otra hora: con el mismo profesional si se puede
  async function ofrecerHoraPorAviso(sock, ctx, datos) {
    const { jid } = ctx;
    let prof = null;
    if (datos.profesional_texto) {
      try {
        const id = await profesionalPorNombreCompleto(datos.profesional_texto);
        if (id) {
          const catalogo = await rpc('bot_menu_todos', {}) || [];
          prof = catalogo.find((c) => c.profesional_user_id === id) || null;
        }
      } catch (err) {
        console.error('⚠️ No se pudo ubicar al profesional del aviso:', err.message);
      }
    }
    await anotar(jid, 'responde_aviso', `${datos.tipo || 'aviso'}${prof ? ' · ' + prof.nombre_mostrar : ''}`, null);
    if (prof) {
      await enviar(sock, jid, `¡Claro! Le busco otra hora con ${prof.nombre_mostrar} 😊`);
      return pasoDias(sock, ctx, {
        especialidad: prof.especialidad,
        profesional: { id: prof.profesional_user_id, nombre: prof.nombre_mostrar, dias: prof.dias },
      });
    }
    await enviar(sock, jid, '¡Claro! Le busco una hora 😊');
    return pasoEspecialidades(sock, ctx);
  }

  // Respuesta a un aviso. Devuelve false si no tiene que ver con el aviso, y
  // entonces se atiende como cualquier otro mensaje.
  async function responderAviso(sock, ctx, texto, datos, op) {
    const { jid } = ctx;
    if (op !== null) return false;   // apretó un número: va al menú normal

    if (datos.tipo === 'hora_liberada') {
      if (rechazaAviso(texto)) {
        await borrar(jid);
        await enviar(sock, jid, 'Perfecto, no se preocupe 😊 Cualquier cosa, escríbanos por aquí.');
        return true;
      }
      if (aceptaAviso(texto)) {
        await derivar(sock, ctx,
          '⏱️ Quiere la hora liberada que se le ofreció (lista de espera). Confirmarle rápido', texto);
        return true;
      }
      return false;
    }

    if (datos.tipo === 'inasistencia' || datos.tipo === 'ofrece_hora') {
      if (rechazaAviso(texto)) {
        await borrar(jid);
        await enviar(sock, jid,
          'Perfecto, no se preocupe 😊 Cuando quiera tomar una hora, escríbanos por aquí.');
        await anotar(jid, 'responde_aviso', `${datos.tipo} · no quiere hora ahora`, texto);
        return true;
      }
      if (aceptaAviso(texto)) {
        await ofrecerHoraPorAviso(sock, ctx, datos);
        return true;
      }
    }
    return false;
  }

  // Identifica al paciente; si el número tiene varias fichas pide el RUT
  async function resolverPaciente(sock, ctx, proposito, datos) {
    const r = await rpc('bot_resolver_paciente', { p_telefono: ctx.telefono, p_rut: datos.rut || null });
    if (r?.ok) return r;
    if (r?.pedir_rut) {
      const fichas = await rpc('bot_fichas_del_numero', { p_telefono: ctx.telefono });
      if (!fichas?.length) {
        await derivar(sock, ctx, 'No se pudieron listar las fichas del número', null);
        return null;
      }
      const lista = fichas.map((f) => ({ nombre: f.nombre_corto, rut: f.rut }));
      await guardar(ctx.jid, 'quien', {
        ...datos, proposito, fichas: lista,
        // Las etiquetas DE ESTE paso. Sin esto hereda las del paso anterior
        // (las horas), y el nombre que escribe el paciente se compara contra
        // "17:00 Dr. Morgado" en vez de contra las fichas.
        etiquetas: lista.map((f) => f.nombre),
      });
      await enviar(sock, ctx.jid,
        'En este número tengo varias fichas. ¿Para quién es?\n\n' +
        listar(lista.map((f) => f.nombre)) +
        '\n\n9 · Ninguno de estos' + PIE_VOLVER);
      return null;
    }
    return r;  // sin ficha, o error
  }

  // ── paso: elegir especialidad ──
  async function pasoEspecialidades(sock, ctx, datos = {}) {
    const esp = await rpc('bot_menu_especialidades', {});
    if (!esp?.length) {
      return derivar(sock, ctx, 'No hay especialidades configuradas para agendar', null);
    }
    const nombres = esp.map((e) => e.especialidad);
    await guardar(ctx.jid, 'esp', {
      ...datos, especialidades: nombres, etiquetas: nombres,
    });
    await enviar(sock, ctx.jid,
      '¿Para qué necesita la hora?\n\n' +
      listar(nombres.map((n) => ESPECIALIDAD_ETIQUETA[n] || n)) + PIE_VOLVER);
  }

  // ── paso: elegir profesional ──
  async function pasoProfesionales(sock, ctx, datos) {
    const profs = await rpc('bot_menu_profesionales', { p_especialidad: datos.especialidad });
    if (!profs?.length) {
      return derivar(sock, ctx, `Sin profesionales en ${datos.especialidad}`, null);
    }
    const lista = profs.map((p) => ({ id: p.profesional_user_id, nombre: p.nombre_mostrar, dias: p.dias }));

    // Si hay uno solo, no se pregunta
    if (lista.length === 1) {
      return pasoDias(sock, ctx, { ...datos, profesional: lista[0] });
    }

    await guardar(ctx.jid, 'prof', {
      ...datos, profesionales: lista,
      etiquetas: lista.map((p) => `${p.nombre} ${p.dias || ''}`),
    });
    await enviar(sock, ctx.jid,
      `${ESPECIALIDAD_ETIQUETA[datos.especialidad] || datos.especialidad}. ¿Con quién?\n\n` +
      listar(lista.map((p) => `${p.nombre} (${p.dias})`)) +
      '\n\n9 · Con el primero que tenga hora' + PIE_VOLVER);
  }

  // Cuanto hay que bloquear con ese profesional. Sale de bot_duracion, que se
  // calculo con el tiempo real de atencion y que recepcion puede ajustar.
  async function duracionDe(profId, tipo = 'evaluacion') {
    try {
      const m = await rpc('bot_duracion_min', {
        p_profesional_user_id: profId || null, p_tipo: tipo,
      });
      return Number(m) > 0 ? Number(m) : 30;
    } catch (err) {
      console.error('⚠️ No se pudo leer la duración:', err.message);
      return 30;
    }
  }

  // ── paso: elegir DIA ──
  // Antes se paginaban las horas de 5 en 5 y llegar a la otra semana costaba
  // seis pantallas. Ahora se elige el dia primero.
  async function pasoDias(sock, ctx, datos, desde = null) {
    const { jid } = ctx;

    // Primera vez o control. Cambia cuánto dura la hora, así que hay que
    // saberlo ANTES de mostrar los días: con 15 o con 45 minutos la agenda
    // ofrece horas distintas.
    // Al paciente nuevo no se le pregunta: no puede tener un control de algo
    // que todavía no empieza. En una urgencia tampoco: se le da la hora y ya.
    if (!datos.tipo && !datos.urgencia && !datos.cita && !desde) {
      const hist = await rpc('bot_tiene_historial', {
        p_telefono: ctx.telefono,
        p_profesional_user_id: datos.profesional?.id || null,
      }).catch((e) => {
        console.error('⚠️ No se pudo revisar el historial:', e.message);
        return null;
      });
      if (hist && hist.tiene) {
        await guardar(jid, 'tipo', { ...datos, etiquetas: ETIQUETAS_TIPO });
        await enviar(sock, jid,
          '¿Es una hora nueva por algo que quiere revisarse, o es el control ' +
          'de un tratamiento que ya tiene con nosotros?\n\n' +
          '1 · Es para revisarme algo\n' +
          '2 · Es un control de mi tratamiento' + PIE_VOLVER);
        return true;
      }
      datos = { ...datos, tipo: 'evaluacion' };
    }

    const vent = ventanaDe(datos.cuando) || ventanaDeDiaDelMes(datos.dia_mes);
    let dias = await rpc('bot_dias_disponibles', {
      p_profesional_user_id: datos.profesional?.id || null,
      p_especialidad: datos.profesional ? null : (datos.especialidad || null),
      p_dias: vent ? vent.dias : 60,
      p_max_dias: 6,
      p_desde: desde || (vent ? vent.desde : null),
      p_duracion_min: await duracionDe(datos.profesional?.id, datos.tipo),
      p_excluir_cita_id: datos.cita?.cita_id || null,
      p_franja: datos.franja || null,
    }) || [];

    const fueraDeTope = dias.length && !dias.every((d) => dentroDelTope(d.fecha));
    dias = dias.filter((d) => dentroDelTope(d.fecha));

    // Pidió "hoy" o "mañana" y no hay nada: se le dice y se le ofrece lo que sí
    if (!dias.length && vent && !desde) {
      const sinVentana = { ...datos, cuando: null, dia_mes: null };
      const cuandoTexto = datos.cuando
        ? (/^(hoy|mañana)$/.test(datos.cuando) ? datos.cuando : `el ${datos.cuando}`)
        : `desde el ${datos.dia_mes}`;
      await enviar(sock, jid,
        `No me queda ninguna hora para ${cuandoTexto}` +
        (datos.franja ? ` en la ${datos.franja}` : '') +
        (datos.profesional ? ` con ${datos.profesional.nombre}` : '') +
        '. Le muestro las fechas más próximas:');
      return pasoDias(sock, ctx, sinVentana);
    }

    // Pidió una franja y no hay nada en ella: se le ofrece la otra en vez de
    // decirle que no hay horas, que seria falso.
    if (!dias.length && datos.franja && !desde) {
      const sinFranja = { ...datos, franja: null };
      const hay = await rpc('bot_dias_disponibles', {
        p_profesional_user_id: datos.profesional?.id || null,
        p_especialidad: datos.profesional ? null : (datos.especialidad || null),
        p_dias: 60, p_max_dias: 6, p_desde: null,
        p_duracion_min: await duracionDe(datos.profesional?.id, datos.tipo),
        p_excluir_cita_id: datos.cita?.cita_id || null, p_franja: null,
      }) || [];
      if (hay.length) {
        const quien = datos.profesional ? ` ${datos.profesional.nombre}` : '';
        await enviar(sock, jid,
          `En la ${datos.franja}${quien ? ' no atiende' + quien : ' no hay horas'}. ` +
          'Le muestro lo que sí hay:');
        return pasoDias(sock, ctx, sinFranja);
      }
    }

    if (!dias.length) {
      if (desde) {
        await enviar(sock, jid,
          (fueraDeTope
            ? 'Hasta ahí llega la agenda: no puedo tomar horas a más de cuatro meses.'
            : 'No me quedan más fechas después de esas.') +
          ' Escriba 0 para volver al menú.');
        return true;
      }
      const quien = datos.profesional ? ` con ${datos.profesional.nombre}` : '';
      await enviar(sock, jid,
        `No me queda ninguna hora disponible${quien} en las próximas semanas. ` +
        'Le aviso al equipo para que la contacten y le busquen una alternativa.');
      await anotar(jid, 'sin_cupo', datos.especialidad || '-', null);
      await avisarRecepcion(sock,
        `📨 Sin cupo para lo que pidió el paciente\nWhatsApp: +${ctx.telefono || jid}\n` +
        `Pidió: ${datos.especialidad || '-'}${datos.profesional ? ' con ' + datos.profesional.nombre : ''}`);
      return true;
    }

    await guardar(jid, 'dia', {
      ...datos, dias, ultima_fecha: dias.at(-1).fecha,
      // Desde dónde se armó esta página, para poder volver a ELLA y no al
      // principio cuando el paciente retrocede desde las horas.
      desde_dias: desde || null,
      etiquetas: dias.map((d) => `${d.dia} ${fechaCorta(d.fecha)}`),
    });
    const quien = datos.profesional ? ` con ${datos.profesional.nombre}` : '';
    await enviar(sock, jid,
      (desde ? 'Estas son las siguientes fechas:' : `¿Qué día le acomoda${quien}?`) +
      '\n\n' + listar(dias.map(etiquetaDia)) +
      '\n\n8 · Ver más fechas' + PIE_VOLVER);
    return true;
  }

  // ── paso: elegir hora DENTRO de un dia ──
  async function pasoHorasDelDia(sock, ctx, datos, pagina = 0) {
    const { jid } = ctx;
    const horas = await rpc('bot_horas_del_dia', {
      p_fecha: datos.fecha,
      p_especialidad: datos.profesional ? null : (datos.especialidad || null),
      p_profesional_user_id: datos.profesional?.id || null,
      p_franja: datos.franja || null,
      p_excluir_cita_id: datos.cita?.cita_id || null,
      p_duracion_min: await duracionDe(datos.profesional?.id, datos.tipo),
      p_max_resultados: 60,
    }) || [];

    if (!horas.length) {
      await enviar(sock, jid, 'Ese día se acaba de llenar. Le muestro otras fechas.');
      return pasoDias(sock, ctx, datos);
    }

    const lista = horas.map((h) => ({
      fecha: h.fecha, dia: h.dia, hora: h.hora,
      prof_id: h.profesional_user_id, nombre: h.profesional,
    }));

    const PORPAG = 6;
    const total = Math.ceil(lista.length / PORPAG);
    const pag = ((pagina % total) + total) % total;          // da la vuelta
    const trozo = lista.slice(pag * PORPAG, pag * PORPAG + PORPAG);

    await guardar(jid, 'hora', {
      ...datos, horas: trozo, pagina: pag, hay_mas: total > 1, del_dia: true,
      etiquetas: trozo.map((h) => `${h.hora} ${h.nombre}`),
    });

    const cabecera = pag === 0
      ? `${capitalizar(lista[0].dia)} ${fechaCorta(datos.fecha)}. ¿A qué hora?`
      : `Más horas del ${lista[0].dia} ${fechaCorta(datos.fecha)}:`;

    await enviar(sock, jid,
      cabecera + '\n\n' + listar(trozo.map((h) => `${h.hora} hrs — ${h.nombre}`)) +
      (total > 1 ? '\n\n7 · Ver más horas de ese día\n8 · Elegir otro día'
                 : '\n\n8 · Elegir otro día') + PIE_VOLVER);
    return true;
  }

  // ── paso: elegir hora ──
  async function pasoHoras(sock, ctx, datos, desde = null) {
    let lista = [];

    if (datos.profesional) {
      // Se le piden a la base LAS HORAS DE ESE PROFESIONAL. Filtrar después no
      // sirve: quien atiende pocos días nunca entra en las más próximas de todos.
      const h = await rpc('bot_horas_de_profesional', {
        p_profesional_user_id: datos.profesional.id,
        p_dias: 45,
        p_max_resultados: 5,
        p_desde: desde,
        p_duracion_min: 30,
      });
      lista = h || [];
    } else {
      const h = await rpc('bot_proximas_horas', {
        p_dias: 30, p_duracion_min: 30,
        p_especialidad: datos.especialidad || null,
        p_profesional_nombre: null, p_franja: null,
        p_max_resultados: 5, p_desde: desde,
      });
      lista = h || [];
    }

    if (!lista.length) {
      await borrar(ctx.jid);
      await pausarBot(ctx.jid, cfg.pausaHumanoMin);
      const quien = datos.profesional ? ` con ${datos.profesional.nombre}` : '';
      await enviar(sock, ctx.jid,
        `No me queda ninguna hora disponible${quien} en las próximas semanas. ` +
        'Le aviso al equipo para que la contacten y le busquen una alternativa.');
      await anotar(ctx.jid, 'sin_cupo', datos.especialidad || '-', null);
      await avisarRecepcion(sock,
        `📨 Sin cupo para lo que pidió el paciente\nWhatsApp: +${ctx.telefono || ctx.jid}\n` +
        `Pidió: ${datos.especialidad || '-'}${datos.profesional ? ' con ' + datos.profesional.nombre : ''}`);
      return;
    }

    const horasGuardadas = lista.map((h) => ({
      fecha: h.fecha, dia: h.dia, hora: h.hora,
      prof_id: h.profesional_user_id, nombre: h.profesional,
    }));

    await guardar(ctx.jid, 'hora', {
      ...datos, horas: horasGuardadas, ultima_fecha: horasGuardadas.at(-1).fecha,
      etiquetas: horasGuardadas.map(etiquetaHora),
    });
    await enviar(sock, ctx.jid,
      'Horas disponibles:\n\n' + listar(horasGuardadas.map(etiquetaHora)) +
      '\n\n8 · Ver fechas más adelante' + PIE_VOLVER);
  }

  // Lo que queda escrito en la cita. Recepción lo lee en la agenda, y de aquí
  // sale después la duración si el paciente la cambia de fecha.
  function motivoDe(datos) {
    if (datos.urgencia) return 'URGENCIA — dolor (agendado por WhatsApp)';
    // "General" suelto no se entiende en la agenda; el resto sí
    const esp = ESPECIALIDAD_ETIQUETA[datos.especialidad]
      ? (datos.especialidad === 'General' ? 'general' : datos.especialidad)
      : null;
    if (datos.es_control) return esp ? `Control ${esp}` : 'Control';
    return esp ? `Evaluación ${esp}` : 'Consulta';
  }

  // ── cierre: agendar ──
  async function agendar(sock, ctx, datos, pac) {
    const h = datos.hora_elegida;
    const r = await rpc('bot_agendar', {
      p_telefono: ctx.telefono,
      p_profesional_user_id: h.prof_id,
      p_inicio: `${h.fecha}T${h.hora}:00`,
      p_duracion_min: await duracionDe(h.prof_id, datos.tipo),
      p_motivo: motivoDe(datos),
      p_rut: datos.rut || pac?.rut || null,
      p_nombre: datos.nombre || null,
      p_apellido: datos.apellido || null,
      p_fecha_nacimiento: datos.fecha_nacimiento || null,
      p_email: datos.email || null,
      p_permitir_adicional: datos.permitir_adicional === true,
    });

    if (r?.ok) {
      await borrar(ctx.jid);
      await enviar(sock, ctx.jid,
        `Listo ✅ Su hora quedó tomada para el ${etiquetaHora(h)}.\n` +
        'La esperamos 10 minutos antes, con su cédula. Si necesita algo más, escríbame.');
      await anotar(ctx.jid, datos.urgencia ? 'urgencia' : 'agendo',
        `${r.inicio} · ${r.profesional}`, null);
      await (datos.urgencia ? avisarRecepcion : auditar)(sock,
        `${datos.urgencia ? '🚨 URGENCIA agendada' : '🗓️ Hora agendada'} por el bot\n` +
        `${r.paciente}${r.paciente_nuevo ? ' (ficha NUEVA)' : ''}\n` +
        `${r.inicio} · ${r.profesional}\n` +
        `Motivo: ${datos.urgencia ? 'dolor — revisar si se puede adelantar' : (datos.especialidad || 'Consulta')}`);
      return;
    }

    // Ya tiene hora: se le ofrece cambiarla o tomar una adicional
    if (r?.usar_reagendar) {
      const citas = (r.horas_que_ya_tiene || []).map((c) => ({ cita_id: c.cita_id, inicio: c.inicio, motivo: c.motivo }));
      await guardar(ctx.jid, 'ya_tiene', { ...datos, citas });
      await enviar(sock, ctx.jid,
        `Veo que ya tiene una hora agendada:\n${etiquetaCita(citas[0])}\n\n` +
        `Y la que acaba de elegir es:\n${etiquetaHora(h)}\n\n` +
        '1 · Dejar solo la nueva (suelto la anterior)\n' +
        '2 · Quiero las dos' + PIE_VOLVER);
      return;
    }

    if (r?.rut_invalido) {
      const parcial = { ...(datos.parcial || datos), rut: null };
      await guardar(ctx.jid, 'datos', { ...datos, rut: null, parcial },
        (datos.intentos_rut || 0) + 1);
      await enviar(sock, ctx.jid,
        'El RUT no me calza. ¿Me lo confirma con el dígito verificador? Por ejemplo 12.345.678-5.');
      return;
    }

    // Cosas que el paciente puede corregir: se le vuelve a pedir, no se deriva
    const motivo = String(r?.motivo || '');
    if (/fecha de nacimiento no es posible/iu.test(motivo)) {
      const parcial = { ...(datos.parcial || datos), fecha_nacimiento: null };
      await guardar(ctx.jid, 'datos', { ...datos, fecha_nacimiento: null, parcial });
      await enviar(sock, ctx.jid,
        'Esa fecha de nacimiento no me cuadra. ¿Me la confirma? Por ejemplo 30/01/2002.');
      return;
    }
    if (/correo no tiene formato valido/iu.test(motivo)) {
      const parcial = { ...(datos.parcial || datos), email: null };
      await guardar(ctx.jid, 'datos', { ...datos, email: null, parcial });
      await enviar(sock, ctx.jid, 'Ese correo no me cuadra. ¿Me lo escribe de nuevo?');
      return;
    }
    if (/faltan datos/iu.test(motivo)) {
      await guardar(ctx.jid, 'datos', datos);
      await enviar(sock, ctx.jid,
        'Me faltan datos para abrir su ficha: nombre y apellido, RUT, ' +
        'fecha de nacimiento y un correo. ¿Me los escribe en un mensaje?');
      return;
    }

    // La hora se ocupó entremedio: se vuelve a ofrecer. Pero si vuelve a fallar,
    // es que la lista y el agendamiento no se están poniendo de acuerdo: ahí no
    // se reintenta más, porque el paciente queda dando vueltas sin entender nada.
    if (/no esta disponible|ya esta tomado|no es un bloque/i.test(String(r?.motivo || ''))) {
      const fallos = (datos.fallos_hora || 0) + 1;
      if (fallos >= 2) {
        console.error(`⚠️ La hora ${h?.fecha} ${h?.hora} se ofrece pero no se puede agendar. ` +
          `Posible desajuste de duración.`);
        return derivar(sock, ctx,
          `El bot ofreció una hora que después no pudo tomar (${h?.fecha} ${h?.hora}). ` +
          'Hay que agendarla a mano y revisar la agenda.', null);
      }
      await enviar(sock, ctx.jid, 'Esa hora se acaba de ocupar. Le muestro las que quedan.');
      const conFallo = { ...datos, fallos_hora: fallos };
      return conFallo.fecha
        ? pasoHorasDelDia(sock, ctx, conFallo, conFallo.pagina || 0)
        : pasoHoras(sock, ctx, conFallo);
    }

    return derivar(sock, ctx, `No se pudo agendar: ${r?.motivo || 'error'}`, null);
  }

  // ── consultar: solo LEE y responde cuando es su hora ──
  async function pasoMisHoras(sock, ctx, texto) {
    const { jid } = ctx;
    const pac = await resolverPaciente(sock, ctx, 'consultar', {});
    if (!pac) return true;                       // esta preguntando para quien es
    if (!pac.ok) {
      if (pac.rut_ajeno) {
        await derivar(sock, ctx, 'Preguntó por la hora de un RUT que no pertenece a este número', texto);
        return true;
      }
      await enviar(sock, jid, 'No encuentro una ficha con este número, así que no tengo horas suyas registradas.');
      await mostrarMenu(sock, ctx);
      return true;
    }

    const mis = await rpc('bot_mis_citas', { p_telefono: ctx.telefono, p_rut: null });
    const citas = mis?.citas || [];

    if (!citas.length) {
      await enviar(sock, jid, 'No tengo ninguna hora agendada a su nombre por ahora.');
      await mostrarMenu(sock, ctx);
      return true;
    }

    const cierre = '\n\nLa esperamos 10 minutos antes, con su cédula.';
    await enviar(sock, jid, citas.length === 1
      ? `Tiene una hora el ${etiquetaCita(citas[0])}.${cierre}`
      : `Tiene ${citas.length} horas agendadas:\n\n` +
        citas.map((c) => `• ${etiquetaCita(c)}`).join('\n') + cierre);

    await guardar(jid, 'menu');
    return true;
  }

  // ── cambio de hora: primero el dia, igual que al agendar ──
  async function pasoDiasCambio(sock, ctx, datos, desde = null) {
    const { jid } = ctx;
    const c = datos.cita;

    // La hora nueva debe durar lo mismo que el tipo de atencion de la vieja:
    // un control de ortodoncia no se mueve a un bloque de evaluacion.
    if (!datos.tipo) {
      try {
        datos = { ...datos, tipo: await rpc('bot_tipo_motivo', { p_motivo: c.motivo || '' }) };
      } catch (_) { /* queda en evaluacion */ }
    }

    let dias = await rpc('bot_dias_disponibles', {
      p_profesional_user_id: c.profesional_user_id || null,
      p_especialidad: null,
      p_dias: 60,
      p_max_dias: 6,
      p_desde: desde,
      p_duracion_min: await duracionDe(c.profesional_user_id, datos.tipo),
      p_excluir_cita_id: c.cita_id,          // su propia hora no cuenta como ocupada
    }) || [];

    const fueraDeTope = dias.length && !dias.every((d) => dentroDelTope(d.fecha));
    dias = dias.filter((d) => dentroDelTope(d.fecha));

    if (!dias.length) {
      if (desde) {
        await enviar(sock, jid,
          (fueraDeTope
            ? 'Hasta ahí llega la agenda: no puedo mover la hora a más de cuatro meses.'
            : 'No me quedan más fechas después de esas.') +
          ' Escriba 0 para volver al menú.');
        return true;
      }
      return derivar(sock, ctx, 'Quiere cambiar su hora y no hay cupo disponible', null);
    }

    await guardar(jid, 'cambiar_dia', {
      ...datos, dias, ultima_fecha: dias.at(-1).fecha,
      desde_dias: desde || null,
      etiquetas: dias.map((d) => `${d.dia} ${fechaCorta(d.fecha)}`),
    });
    await enviar(sock, jid,
      (desde
        ? 'Estas son las siguientes fechas:'
        : `Su hora actual es el ${etiquetaCita(c)}. ¿Para qué día la cambiamos?`) +
      '\n\n' + listar(dias.map(etiquetaDia)) +
      '\n\n8 · Ver más fechas' + PIE_VOLVER);
    return true;
  }

  async function pasoHorasCambio(sock, ctx, datos, pagina = 0) {
    const { jid } = ctx;
    const c = datos.cita;

    const horas = await rpc('bot_horas_del_dia', {
      p_fecha: datos.fecha,
      p_especialidad: null,
      p_profesional_user_id: c.profesional_user_id || null,
      p_franja: null,
      p_excluir_cita_id: c.cita_id,
      p_duracion_min: await duracionDe(c.profesional_user_id, datos.tipo),
      p_max_resultados: 60,
    }) || [];

    if (!horas.length) {
      await enviar(sock, jid, 'Ese día se acaba de llenar. Le muestro otras fechas.');
      return pasoDiasCambio(sock, ctx, datos);
    }

    const lista = horas.map((h) => ({
      fecha: h.fecha, dia: h.dia, hora: h.hora,
      prof_id: h.profesional_user_id, nombre: h.profesional,
    }));

    const PORPAG = 6;
    const total = Math.ceil(lista.length / PORPAG);
    const pag = ((pagina % total) + total) % total;
    const trozo = lista.slice(pag * PORPAG, pag * PORPAG + PORPAG);

    await guardar(jid, 'cambiar_hora', {
      ...datos, horas: trozo, pagina: pag, hay_mas: total > 1,
      etiquetas: trozo.map((h) => `${h.hora} ${h.nombre}`),
    });

    await enviar(sock, jid,
      (pag === 0
        ? `${capitalizar(lista[0].dia)} ${fechaCorta(datos.fecha)}. ¿A qué hora?`
        : `Más horas del ${lista[0].dia} ${fechaCorta(datos.fecha)}:`) +
      '\n\n' + listar(trozo.map((h) => `${h.hora} hrs — ${h.nombre}`)) +
      (total > 1 ? '\n\n7 · Ver más horas de ese día\n8 · Elegir otro día'
                 : '\n\n8 · Elegir otro día') + PIE_VOLVER);
    return true;
  }

  // ── paso: elegir cual de sus horas anular o cambiar ──
  async function pasoMisCitas(sock, ctx, accion, texto) {
    const { jid } = ctx;
    const pac = await resolverPaciente(sock, ctx, accion, {});
    if (!pac) return true;
    if (!pac.ok) {
      if (pac.rut_ajeno) {
        await derivar(sock, ctx, 'Intentó usar un RUT que no pertenece a este número', texto);
        return true;
      }
      await enviar(sock, jid, 'No encuentro una ficha con este número, así que no tengo horas suyas registradas.');
      await mostrarMenu(sock, ctx);
      return true;
    }
    const mis = await rpc('bot_mis_citas', { p_telefono: ctx.telefono, p_rut: null });
    const citas = mis?.citas || [];
    if (!citas.length) {
      await enviar(sock, jid, 'No tiene horas agendadas por ahora.');
      await mostrarMenu(sock, ctx);
      return true;
    }
    await guardar(jid, accion === 'anular' ? 'anular_cual' : 'cambiar_cual', { citas });
    await enviar(sock, jid,
      `¿Cuál hora quiere ${accion === 'anular' ? 'anular' : 'cambiar'}?\n\n` +
      listar(citas.map(etiquetaCita)) + PIE_VOLVER);
    return true;
  }

  // Que intencion esta atendiendo cada paso. Sirve para no reiniciar un flujo
  // cuando el paciente escribe algo que pide lo mismo que ya esta haciendo.
  // Pasos binarios: a que opcion equivale un "si" y un "no"
  const SI_NO_DEL_PASO = {
    anular_confirmar: { si: 1, no: 2 },
  };

  const INTENCION_DEL_PASO = {
    esp: 'agendar', prof: 'agendar', tipo: 'agendar', dia: 'agendar',
    hora: 'agendar', datos: 'agendar',
    anular_cual: 'anular', anular_confirmar: 'anular',
    cambiar_cual: 'cambiar', cambiar_dia: 'cambiar', cambiar_hora: 'cambiar',
    confirmar_cual: 'confirmar', recordatorio_no: 'cambiar',
    ya_tiene: 'agendar',
  };

  // 'quien' sirve a la acción que venía en curso, sea cual sea
  function intencionDelPaso(paso, datos) {
    if (paso === 'quien') return datos.proposito || null;
    return INTENCION_DEL_PASO[paso];
  }

  // ── texto libre: una llamada a la IA para saber a qué paso saltar ──
  //
  // La IA NO le escribe nada al paciente y NO toca la agenda. Solo elige entre
  // opciones cerradas y valida contra lo que existe en la base. Si no está
  // segura, devuelve false y el menú sigue exactamente como antes.
  async function intentarTextoLibre(sock, ctx, texto, pasoActual = null, datosActuales = {}) {
    if (!clasificar) return false;
    const limpio = String(texto || '').trim();

    // No vale gastar una llamada en un numero suelto
    if (/^\d+$/.test(limpio)) return false;

    // Se le quita el saludo del principio para ver si queda algo que entender.
    // OJO: "hola necesito hora con la dra barbara" SI debe clasificarse; lo que
    // no vale la pena es un "hola" a secas.
    const nucleo = normalizar(limpio)
      .replace(/^((hola+|buenas|buen dia|buenos dias|buenas tardes|buenas noches|hey|hello|alo|alooo?)[\s,.!¡¿?]*)+/u, '')
      .replace(/^(como esta[s]?|como va|que tal|como anda[s]?)[\s,.!¡¿?]*/u, '')
      .replace(/^(estimad[oa]s?|disculpe|perdon|por favor|una consulta|consulta|queria consultar|quiero consultar)[\s,.!¡¿?]*/u, '')
      .trim();

    if (nucleo.length < 6) return false;                       // era solo un saludo
    // Coincidencia COMPLETA, no por prefijo: "no, control de ortodoncia" empieza
    // con "no" y es un mensaje real que hay que entender.
    if (/^(si|no|ok|ya|listo|gracias|muchas gracias|ok gracias|ya gracias|si gracias)$/u
        .test(nucleo)) return false;

    let catalogo = [];
    try {
      catalogo = (await rpc('bot_menu_todos', {})) || [];
    } catch (err) {
      console.error('⚠️ No se pudo leer el catálogo:', err.message);
      return false;
    }
    if (!catalogo.length) return false;

    let r;
    try {
      r = await clasificar(limpio, catalogo);
    } catch (err) {
      console.error('⚠️ Clasificador falló:', err.message);
      return false;   // cae al comportamiento de siempre
    }
    if (!r) {
      console.log('🧠 clasificador desactivado o sin respuesta (revisa MODO_ENTRADA en el .env)');
      return false;
    }

    // La especialidad y el profesional se validan contra la base, nunca se
    // confía en el texto que devolvió el modelo
    const espDetectada = catalogo.find((c) => normalizar(c.especialidad) === normalizar(r.especialidad));
    let profDetectado = r.profesional
      ? catalogo.find((c) => normalizar(c.nombre_mostrar) === normalizar(r.profesional))
      : null;

    // Si no calza exacto, se busca por apellido: los pacientes escriben
    // "doctor Nicolas Provoste" cuando es Diego Provoste. Solo vale si ese
    // apellido corresponde a UNA sola persona; si hay dos, no se adivina.
    if (!profDetectado && r.profesional) {
      const palabras = normalizar(r.profesional)
        .replace(/\b(dr|dra|doctor|doctora|don|doña|podologa|podologo)\b/gu, '')
        .split(/\s+/).filter((w) => w.length >= 5);
      for (const w of palabras) {
        const calzan = catalogo.filter((c) => normalizar(c.nombre_mostrar).includes(w));
        if (calzan.length === 1) { profDetectado = calzan[0]; break; }
      }
      if (profDetectado) {
        console.log(`🧠 "${r.profesional}" se interpretó como ${profDetectado.nombre_mostrar}`);
      }
    }

    // Último intento, contra el nombre COMPLETO que tiene la clínica: la lista
    // dice "Dr. Víctor Morgado" pero en la ficha es VICTOR EDUARDO MORGADO
    // AHUMADA, y el paciente escribe cualquiera de esos pedazos. La base solo
    // responde cuando calza con una sola persona.
    if (!profDetectado) {
      const porNombre = await rpc('bot_profesional_por_texto', { p_texto: limpio })
        .catch((e) => { console.error('⚠️ No se pudo buscar el nombre:', e.message); return null; });
      if (porNombre?.profesional_user_id) {
        profDetectado = catalogo.find(
          (c) => c.profesional_user_id === porNombre.profesional_user_id) || null;
        if (profDetectado) {
          console.log(`🧠 el nombre completo apunta a ${profDetectado.nombre_mostrar}`);
        }
      }
    }
    // Dentro de un flujo, solo se cambia de rumbo si pide algo DISTINTO. Si pide
    // lo mismo que ya esta haciendo, es una respuesta mal escrita, no un cambio
    // de tema: se le insiste con las opciones en vez de mandarlo al principio.
    // Pero CORREGIR no es repetir. Estando en "¿con quién?" de General, un
    // "no, control de ortodoncia" pide lo mismo (agendar) con otra especialidad:
    // hay que hacerle caso, no insistirle con los números.
    const enCurso = intencionDelPaso(pasoActual, datosActuales);
    if (enCurso && r.intencion === enCurso) {
      const espAhora = normalizar(datosActuales.especialidad || '');
      const profAhora = datosActuales.profesional?.id || null;
      const franjaAhora = datosActuales.franja || null;
      const franjaNueva = (r.franja === 'mañana' || r.franja === 'tarde') ? r.franja : null;

      const corrigeEsp = espDetectada && normalizar(espDetectada.especialidad) !== espAhora;
      const corrigeProf = profDetectado && profDetectado.profesional_user_id !== profAhora;
      const corrigeFranja = franjaNueva && franjaNueva !== franjaAhora;
      const quiereOtro = r.otro_profesional === true && profAhora;

      if (!corrigeEsp && !corrigeProf && !corrigeFranja && !quiereOtro) {
        console.log(`🧠 Texto libre → ${r.intencion}, que es lo que ya está haciendo: no se reinicia`);
        return false;
      }
      console.log(`🧠 Texto libre → corrige a ${espDetectada?.especialidad || ''}` +
        `${profDetectado ? ' · ' + profDetectado.nombre_mostrar : ''}`);
    }

    if (r.confianza !== 'alta') {
      console.log(`🧠 Texto libre → ${r.intencion} con confianza BAJA: no se usa`);
      await anotar(ctx.jid, 'confianza_baja', `creyó: ${r.intencion}`, limpio);
      return false;
    }



    const esp = espDetectada, prof = profDetectado;
    console.log(`🧠 Texto libre → ${r.intencion}` +
      (esp ? ` · ${esp.especialidad}` : '') + (prof ? ` · ${prof.nombre_mostrar}` : '') +
      (r.franja ? ` · ${r.franja}` : ''));

    if (r.intencion === 'urgencia') {
      await pasoUrgencia(sock, ctx, limpio);
      return true;
    }
    if (r.intencion === 'consultar') {
      await pasoMisHoras(sock, ctx, limpio);
      return true;
    }
    if (r.intencion === 'anular' || r.intencion === 'cambiar') {
      await pasoMisCitas(sock, ctx, r.intencion, limpio);
      return true;
    }
    if (r.intencion === 'agendar') {
      const franja = ((r.franja === 'mañana' || r.franja === 'tarde') ? r.franja : null)
        || datosActuales.franja || null;
      const cuando = ['hoy', 'mañana', 'esta semana', 'proxima semana', 'lunes',
        'martes', 'miercoles', 'jueves', 'viernes', 'sabado'].includes(r.cuando)
        ? r.cuando : null;
      const diaMes = Number.isInteger(r.dia_mes) ? r.dia_mes : null;
      const espEnCurso = esp?.especialidad || datosActuales.especialidad || null;

      // "con otro doctor": vuelve a la lista de profesionales de esa especialidad,
      // conservando el horario que ya había pedido
      if (r.otro_profesional === true && espEnCurso && !prof) {
        await pasoProfesionales(sock, ctx, { especialidad: espEnCurso, franja, cuando, dia_mes: diaMes });
        return true;
      }

      // Solo corrigió el horario: se queda con el mismo profesional
      if (!esp && !prof && franja && datosActuales.profesional) {
        await pasoDias(sock, ctx, { ...datosActuales, franja, cuando, dia_mes: diaMes });
        return true;
      }

      // Pidió un profesional concreto: derecho a sus horas
      if (prof) {
        await pasoDias(sock, ctx, {
          especialidad: prof.especialidad, franja, cuando, dia_mes: diaMes,
          profesional: { id: prof.profesional_user_id, nombre: prof.nombre_mostrar, dias: prof.dias },
        });
        return true;
      }
      // Pidió una especialidad: derecho a elegir con quién
      if (esp) {
        await pasoProfesionales(sock, ctx, { especialidad: esp.especialidad, franja, cuando, dia_mes: diaMes });
        return true;
      }
      // Quiere hora pero no dijo de qué: el menú de especialidades
      await pasoEspecialidades(sock, ctx);
      return true;
    }

    // Sabemos que necesita una persona: se deriva ahora, no se le muestra un
    // menu que no responde lo que pregunto ni avisa a nadie.
    if (r.intencion === 'recepcion') {
      await derivar(sock, ctx, 'Pregunta que debe responder recepción', limpio);
      return true;
    }

    return false;
  }

  // ───────────────────────── entrada principal ──────────────────────────────

  /**
   * Devuelve true si el mensaje fue atendido por el menú.
   */
  async function manejar(sock, ctx, texto) {
    const { jid } = ctx;
    const estado = await leer(jid);

    // Se demoró más de la cuenta y el bot ya no sabe dónde iba. Hay que
    // DECÍRSELO: si solo se le muestra el menú, su "3" parece ignorado, lo
    // repite, y ese 3 cae en otra opción distinta del menú.
    if (estado?.vencido) {
      await borrar(jid);
      await anotar(jid, 'flujo_vencido', `${estado.minutos} min en el paso ${estado.paso_anterior}`, texto);
      await enviar(sock, jid,
        'Pasó un rato y perdí el hilo de lo que estábamos viendo 😅 ' +
        'Empecemos de nuevo, va a ser más rápido.');
      return mostrarMenu(sock, ctx);
    }

    const paso = estado?.paso || null;
    const datos = estado?.datos || {};
    const op = opcionElegida(texto);
    // No interpretar un número negativo como opción positiva.
    if (paso && paso !== 'datos' && /(?<!\d)[-−–—]\s*\d/u.test(String(texto || '')) && !rutDelTexto(texto)) {
      await enviar(sock, jid, 'Esa no es una opción válida. Responda con el número de una opción mostrada.');
      return true;
    }

    // Pide algo que el bot no agenda: lo ve una persona, no se le ofrece otra cosa
    if (op === null && pideOtroServicio(texto)) {
      return derivar(sock, ctx, 'Pidió un servicio que el bot no agenda', texto);
    }

    // Pregunta por plata. La politica de la clinica es clara: solo se dan los
    // valores establecidos (el bono PAD de Fonasa); el resto lo fija el
    // profesional despues de evaluar, y esa evaluacion es gratis. Antes esto se
    // derivaba a recepcion y el paciente quedaba esperando sin respuesta.
    if (op === null && pidePrecio(texto)) {
      // Si ya se lo explicamos y vuelve a insistir, quiere un numero y eso lo
      // tiene que dar una persona. Repetirle lo mismo seria darle vueltas.
      if (datos.precio_explicado) {
        return derivar(sock, ctx, 'Insiste en saber el valor', texto);
      }
      await anotar(jid, 'pregunta_precio', paso || 'sin flujo', texto);
      await enviar(sock, jid,
        'Los valores dependen de lo que necesite cada paciente, así que se los '
        + 'entrega el profesional una vez que la revisa.\n\n'
        + 'La evaluación *no tiene costo* y en esa misma hora le pasan el '
        + 'presupuesto, sin compromiso.');
      if (!paso || paso === 'menu') {
        return pasoEspecialidades(sock, ctx, { ...datos, precio_explicado: true });
      }
      // Va a la mitad de algo: no se le mueve el paso, solo se deja la marca
      // para no explicarle dos veces lo mismo.
      await guardar(jid, paso, { ...datos, precio_explicado: true });
      await enviar(sock, jid, '¿Seguimos con su hora? Puede responder con el número de arriba 😊');
      return true;
    }

    // Está llegando o va atrasado: no hay nada que agendar, hay que avisar YA
    if (op === null && vieneLlegando(texto)) {
      await enviar(sock, jid, 'Le aviso a recepción en este momento 🏃');
      await avisarRecepcion(sock,
        `🏃 ATRASADO / LLEGANDO — avisar al box\nWhatsApp: +${ctx.telefono || jid}\n` +
        `Dijo: "${texto.slice(0, 180)}"`);
      await pausarBot(jid, cfg.pausaHumanoMin);
      await borrar(jid);
      return true;
    }

    // Dolor o urgencia: se avisa a recepción Y se le ofrece la hora más próxima,
    // para que no quede esperando, sobre todo si la clínica está cerrada.
    if (op === null && esUrgencia(texto)) {
      return pasoUrgencia(sock, ctx, texto);
    }
    return manejarResto(sock, ctx, texto, estado, paso, datos, op);
  }

  // ── urgencia: avisa a recepcion y ofrece la hora mas proxima ──
  async function pasoUrgencia(sock, ctx, texto) {
    const { jid } = ctx;
    {
      await avisarRecepcion(sock,
        `🚨 URGENCIA — el paciente describe dolor o una molestia\nWhatsApp: +${ctx.telefono || jid}\n` +
        `Escribió: "${String(texto).slice(0, 300)}"\nAtender cuanto antes.`);
      console.log(`🚨 Urgencia: ${ctx.telefono || jid}`);

      let urgentes = [];
      try {
        const h = await rpc('bot_proximas_horas', {
          p_dias: 7, p_duracion_min: 30, p_especialidad: 'General',
          p_profesional_nombre: null, p_franja: null, p_max_resultados: 3, p_desde: null,
        });
        urgentes = (h || []).map((x) => ({
          fecha: x.fecha, dia: x.dia, hora: x.hora,
          prof_id: x.profesional_user_id, nombre: x.profesional,
        }));
      } catch (err) {
        console.error('⚠️ No se pudieron buscar horas de urgencia:', err.message);
      }

      const saludo = enHorario()
        ? 'Hola, qué lata que esté con dolor 😔 Ya le avisé al equipo para que la contacten.'
        : 'Hola, qué lata que esté con dolor 😔 A esta hora la clínica está cerrada, pero ya ' +
          'dejé su mensaje primero en la lista.';

      if (!urgentes.length) {
        await borrar(jid);
        await pausarBot(jid, cfg.pausaHumanoMin);
        await enviar(sock, jid, saludo + ` La contactan ${cuandoRespondemos()}.` +
          (cfg.telefonoUrgencias
            ? `\n\nSi está con mucho dolor, la cara hinchada o fiebre, no espere: llámenos al ${cfg.telefonoUrgencias}.`
            : ''));
        return true;
      }

      await guardar(jid, 'hora', {
        especialidad: 'General', urgencia: true,
        horas: urgentes, ultima_fecha: urgentes.at(-1).fecha,
        etiquetas: urgentes.map(etiquetaHora),
      });
      await enviar(sock, jid,
        saludo + '\n\nY le puedo dejar una hora de evaluación tomada ahora mismo, para que no ' +
        'espere. La evaluación no tiene costo. Estas son las más próximas:\n\n' +
        listar(urgentes.map(etiquetaHora)) +
        '\n\n0 · Prefiero que me llamen' +
        (cfg.telefonoUrgencias
          ? `\n\nSi está con mucho dolor, la cara hinchada o fiebre, no espere: llámenos al ${cfg.telefonoUrgencias}.`
          : ''));
      return true;
    }
  }

  async function manejarResto(sock, ctx, texto, estado, paso, datos, op) {
    const { jid } = ctx;

    // Respuesta a un aviso automático (No asistió, presupuesto, lista de espera)
    if (paso === 'aviso') {
      if (await responderAviso(sock, ctx, texto, datos, op)) return true;
      // No tenía que ver con el aviso: se atiende como un chat nuevo
      await borrar(jid);
      return manejarResto(sock, ctx, texto, null, null, {}, op);
    }

    // Respuesta a un recordatorio de cita. Va ANTES de la despedida porque
    // "listo", "dale" y "ok" sirven para las dos cosas.
    if (op === null && (!paso || paso === 'menu') &&
        (esConfirmacion(texto) || esNegativa(texto))) {
      const sit = await rpc('bot_situacion_recordatorio', {
        p_telefono: ctx.telefono, p_jid: jid,
      }) || {};
      const lista = sit.pendientes || [];
      const yaConfirmadas = sit.confirmadas || [];
      const anuladas = sit.anuladas || [];

      // Ya la había confirmado: no se le responde con un menú como si nada
      if (!lista.length && yaConfirmadas.length && esConfirmacion(texto)) {
        const c = yaConfirmadas[0];
        await borrar(jid);
        await enviar(sock, jid,
          `Su hora del ${c.etiqueta} con ${c.profesional} ya estaba confirmada 😊 ` +
          'La esperamos 10 minutos antes, con su cédula.');
        return true;
      }

      // La anularon después de mandar el recordatorio
      if (!lista.length && !yaConfirmadas.length && anuladas.length && sit.hubo_recordatorio) {
        const c = anuladas[0];
        await guardar(jid, 'menu');
        await enviar(sock, jid,
          `Disculpe, su hora del ${c.etiqueta} fue anulada, así que ese recordatorio ` +
          'ya no corría.\n\n1 · Agendar otra hora\n4 · Hablar con recepción');
        await avisarRecepcion(sock,
          `⚠️ Respondió a un recordatorio de una hora ya anulada\n` +
          `WhatsApp: +${ctx.telefono || jid}\n${c.paciente}\n${c.etiqueta} · ${c.profesional}`);
        return true;
      }

      // "No puedo ir" sobre una que ya confirmó: igual hay que dejarla cambiar
      const paraNegativa = lista.length ? lista : (sit.hubo_recordatorio ? yaConfirmadas : []);
      if (paraNegativa.length && esNegativa(texto)) {
        await guardar(jid, 'recordatorio_no', { citas: paraNegativa });
        const c = paraNegativa[0];
        await enviar(sock, jid,
          `Entiendo${saludoCon(c.paciente)}. Su hora es el ${c.etiqueta} con ${c.profesional}.\n\n` +
          '1 · Cambiarla a otro día\n2 · Anularla' + PIE_VOLVER);
        return true;
      }

      if (lista.length) {
        if (esNegativa(texto)) {
          await guardar(jid, 'recordatorio_no', { citas: lista });
          const c = lista[0];
          await enviar(sock, jid,
            `Entiendo${saludoCon(c.paciente)}. Su hora es el ${c.etiqueta} con ${c.profesional}.\n\n` +
            '1 · Cambiarla a otro día\n2 · Anularla' + PIE_VOLVER);
          return true;
        }

        if (lista.length > 1) {
          await guardar(jid, 'confirmar_cual', {
            citas: lista,
            etiquetas: lista.map((c) => `${c.etiqueta} — ${c.profesional} (${c.paciente})`),
          });
          await enviar(sock, jid,
            'Tiene más de una hora en los próximos días. ¿Cuál confirma?\n\n' +
            listar(lista.map((c) => `${c.etiqueta} — ${c.profesional} (${c.paciente})`)) + PIE_VOLVER);
          return true;
        }

        const r = await rpc('bot_confirmar_cita', {
          p_telefono: ctx.telefono, p_cita_id: null, p_jid: jid,
        });
        if (r?.ok) {
          await borrar(jid);
          await enviar(sock, jid,
            `¡Gracias${saludoCon(r.paciente)}! Su hora del ${r.etiqueta} ` +
            `con ${r.profesional} quedó confirmada. La esperamos 10 minutos antes, con su cédula.`);
          await anotar(jid, 'confirmo', r.etiqueta, null);
          await auditar(sock,
            `✅ Confirmó su hora por WhatsApp\n${r.paciente}\n${r.etiqueta} · ${r.profesional}`);
          return true;
        }
        // No se pudo: sigue el camino normal, sin prometer nada
      }
    }

    // Un "gracias" al final no es una opción mal escrita
    if (op === null && esDespedida(texto) && (!paso || paso === 'menu')) {
      await borrar(jid);
      await enviar(sock, jid, enHorario()
        ? 'De nada 😊 Cualquier cosa, escríbame por aquí. ¡Que esté muy bien!'
        : 'De nada 😊 Que tenga buenas noches. Cualquier cosa, escríbame por aquí.');
      return true;
    }

    // Pide hablar con alguien: también directo
    if (op === null && pideHumano(texto)) {
      await derivar(sock, ctx, 'El paciente pidió hablar con una persona', texto);
      return true;
    }

    // Sin flujo abierto: si escribió algo con sentido, se intenta entender;
    // si no, se abre el menú de siempre
    if (!paso) {
      if (op === null && await intentarTextoLibre(sock, ctx, texto)) return true;
      await mostrarMenu(sock, ctx);
      return true;
    }

    // "menu" o 0 vuelve al inicio. En una urgencia, 0 significa "llámenme".
    if (op === 0 || /^(menu|menú|volver|inicio)$/i.test(String(texto).trim())) {
      if (datos.urgencia) {
        await borrar(jid);
        await pausarBot(jid, cfg.pausaHumanoMin);
        await enviar(sock, jid, enHorario()
          ? 'Listo, le aviso al equipo para que la llamen a la brevedad.'
          : `Listo, queda anotado como lo primero y la llaman ${cuandoRespondemos()}.`);
        await avisarRecepcion(sock,
          `🚨 URGENCIA — prefiere que lo llamen, no quiso agendar\nWhatsApp: +${ctx.telefono || jid}`);
        return true;
      }
      await mostrarMenu(sock, ctx);
      return true;
    }

    // El paso de datos es el único que espera texto, no un número
    if (paso !== 'datos' && op === null) {
      // Si el paso pregunta sí o no, un "sí" pelado vale como respuesta
      const sn = SI_NO_DEL_PASO[paso] && respuestaSiNo(texto);
      if (sn && SI_NO_DEL_PASO[paso][sn]) {
        const n = SI_NO_DEL_PASO[paso][sn];
        console.log(`🔢 "${texto}" se entendió como la opción ${n}`);
        return manejar(sock, ctx, String(n));
      }

      // Primero, gratis: ¿está nombrando una de las opciones que tiene en
      // pantalla? "moyra", "la primera", "el jueves". Esto NO llama a la IA.
      const elegida = opcionPorTexto(
        texto,
        etiquetasDelPaso(paso, datos),
        extrasDelPaso(paso, datos),
        paso === 'hora' || paso === 'cambiar_hora',
      );
      // Ojo: 0 es una opción válida (volver al menú) y en JS es falso.
      if (elegida !== null && elegida !== undefined) {
        console.log(`🔢 "${texto}" se entendió como la opción ${elegida}`);
        return manejar(sock, ctx, String(elegida));
      }

      // Pidió una hora del reloj que no está entre las que tiene en pantalla
      if ((paso === 'hora' || paso === 'cambiar_hora') && horasPedidas(normalizar(texto)).length) {
        await enviar(sock, jid, 'A esa hora no me queda cupo. Estas son las que tengo:');
        if (paso === 'cambiar_hora') return pasoHorasCambio(sock, ctx, datos, datos.pagina || 0);
        return datos.del_dia
          ? pasoHorasDelDia(sock, ctx, datos, datos.pagina || 0)
          : pasoHoras(sock, ctx, datos);
      }

      // El paciente escribió su RUT en medio de otra cosa. Pasó de verdad:
      // "yo me estoy atendiendo con el rut 23.701.198-8" y el bot respondió
      // "Perdón, no entendí". Si viene un RUT válido, hay que usarlo.
      //
      // Es seguro hacerlo: la base exige que esa ficha esté asociada a ESTE
      // número. Si el RUT es de otra persona, no entrega nada y se deriva.
      if (paso !== 'datos' && paso !== 'quien') {
        const rutEscrito = rutDelTexto(texto);
        if (rutEscrito) {
          const quien = await rpc('bot_resolver_paciente', {
            p_telefono: ctx.telefono, p_rut: rutEscrito,
          }).catch(() => null);

          if (quien?.ok) {
            console.log(`🪪 Se identificó con su RUT: ${quien.nombre}`);
            await anotar(jid, 'rut_en_texto', quien.nombre, texto);
            await enviar(sock, jid, `Gracias${saludoCon(quien.nombre)}, ya la ubiqué 😊`);
            return manejar(sock, ctx, '0');
          }
          if (quien?.rut_ajeno) {
            await anotar(jid, 'rut_de_otro', 'RUT registrado con otro número', texto);
            await derivar(sock, ctx,
              'Escribió un RUT que está registrado con otro número de WhatsApp', texto);
            return true;
          }
          // RUT válido pero sin ficha: se lo decimos en vez de callar
          await anotar(jid, 'rut_sin_ficha', rutEscrito, texto);
          await enviar(sock, jid,
            'No encuentro una ficha con ese RUT en este número. ' +
            'Le aviso al equipo para que la ayuden.');
          await derivar(sock, ctx, 'Dio un RUT sin ficha asociada a este número', texto);
          return true;
        }
      }

      // En "¿para quién es?", un nombre que no está entre las fichas del
      // número no es un "no entendí": es alguien que no tiene ficha aquí.
      // Antes el paciente recibía "Perdón, no entendí" y quedaba atascado.
      if (paso === 'quien' && pareceNombreDePersona(texto)) {
        console.log(`🙋 "${texto}" no está entre las fichas de este número.`);
        return manejar(sock, ctx, '9');
      }

      // En "¿con quién?", puede estar escribiendo el segundo nombre o el
      // segundo apellido. Se valida contra la MISMA lista que tiene en
      // pantalla, así que no puede terminar en otra parte.
      if (paso === 'prof' && (datos.profesionales || []).length) {
        const porNombre = await rpc('bot_profesional_por_texto', { p_texto: texto })
          .catch(() => null);
        const i = (datos.profesionales || [])
          .findIndex((x) => x.id && x.id === porNombre?.profesional_user_id);
        if (i >= 0) {
          console.log(`🔢 "${texto}" se entendió como la opción ${i + 1} (nombre completo)`);
          return manejar(sock, ctx, String(i + 1));
        }
      }

      // Si no, se intenta entender el texto. Vale en cualquier paso:
      // el paciente puede estar diciendo que se metió donde no quería.
      if (await intentarTextoLibre(sock, ctx, texto, paso, datos)) return true;
      const intentos = (estado.intentos || 0) + 1;
      if (intentos >= 2) {
        await derivar(sock, ctx, 'El paciente escribió en vez de usar el menú', texto);
        return true;
      }
      await guardar(jid, paso, datos, intentos);
      await anotar(jid, 'no_entendio', `paso: ${paso}`, texto);
      await enviar(sock, jid,
        'Perdón, no entendí. Responda con el número de la opción, o escriba 0 para volver al menú.');
      return true;
    }

    switch (paso) {

      case 'menu': {
        if (op === 1) { await pasoEspecialidades(sock, ctx); return true; }
        if (op === 2 || op === 3) {
          return pasoMisCitas(sock, ctx, op === 2 ? 'anular' : 'cambiar', texto);
        }
        if (op === 4) { await derivar(sock, ctx, 'El paciente pidió hablar con recepción', null); return true; }
        await enviar(sock, jid, 'Esa opción no existe. Responda 1, 2, 3 o 4.');
        return true;
      }

      case 'esp': {
        const nombre = (datos.especialidades || [])[op - 1];
        if (!nombre) { await enviar(sock, jid, 'Esa opción no está en la lista. Responda con uno de los números.'); return true; }
        await pasoProfesionales(sock, ctx, { especialidad: nombre });
        return true;
      }

      case 'prof': {
        if (op === 9) { await pasoDias(sock, ctx, { especialidad: datos.especialidad, franja: datos.franja, cuando: datos.cuando, dia_mes: datos.dia_mes }); return true; }
        const p = (datos.profesionales || [])[op - 1];
        if (!p) { await enviar(sock, jid, 'Esa opción no está en la lista. Responda con uno de los números.'); return true; }
        await pasoDias(sock, ctx, { especialidad: datos.especialidad, franja: datos.franja, cuando: datos.cuando, dia_mes: datos.dia_mes, profesional: p });
        return true;
      }

      case 'dia': {
        if (op === 8) {
          const desde = datos.ultima_fecha
            ? new Date(new Date(datos.ultima_fecha + 'T12:00:00Z').getTime() + 86400000)
                .toISOString().slice(0, 10)
            : null;
          return pasoDias(sock, ctx, datos, desde);
        }
        const d = (datos.dias || [])[op - 1];
        if (!d) { await enviar(sock, jid, 'Esa opción no está en la lista. Responda con uno de los números.'); return true; }
        return pasoHorasDelDia(sock, ctx, { ...datos, fecha: d.fecha });
      }

      case 'hora': {
        // Horas de un dia concreto: 7 pasa pagina, 8 vuelve a elegir dia
        if (datos.del_dia && op === 7 && datos.hay_mas) {
          return pasoHorasDelDia(sock, ctx, datos, (datos.pagina || 0) + 1);
        }
        if (datos.del_dia && op === 8) {
          // Vuelve a la MISMA página de fechas en la que estaba, no al principio
          return pasoDias(sock, ctx, datos, datos.desde_dias || null);
        }
        if (op === 8) {
          const desde = datos.ultima_fecha
            ? new Date(new Date(datos.ultima_fecha + 'T12:00:00Z').getTime() + 86400000).toISOString().slice(0, 10)
            : null;
          await pasoHoras(sock, ctx, datos, desde);
          return true;
        }
        const h = (datos.horas || [])[op - 1];
        if (!h) {
          // Un "9" en este paso casi siempre es las 9:00, no la opción 9
          const porHora = opcionPorHora(texto, (datos.horas || []).map((x) => x.hora));
          if (porHora) return manejar(sock, ctx, String(porHora));
          if (horasPedidas(normalizar(texto)).length) {
            await enviar(sock, jid, 'A esa hora no me queda cupo. Estas son las que tengo:');
            return datos.del_dia
              ? pasoHorasDelDia(sock, ctx, datos, datos.pagina || 0)
              : pasoHoras(sock, ctx, datos);
          }
          await enviar(sock, jid, 'Esa hora no está en la lista. Responda con uno de los números.');
          return true;
        }

        const pac = await resolverPaciente(sock, ctx, 'agendar', { ...datos, hora_elegida: h });
        if (!pac) return true;

        if (pac.rut_ajeno) {
          await derivar(sock, ctx, 'Intentó agendar con un RUT que no pertenece a este número', texto);
          return true;
        }

        if (!pac.ok) {
          // Paciente nuevo: se piden los cuatro datos
          await guardar(jid, 'datos', { ...datos, hora_elegida: h });
          await enviar(sock, jid,
            `Perfecto, le reservo el ${etiquetaHora(h)}.\n\n` +
            'Para dejarla tomada necesito cuatro datos en un solo mensaje:\n' +
            'nombre y apellido, RUT con guion, fecha de nacimiento y un correo.\n\n' +
            'Por ejemplo: Ana Soto, 12.345.678-5, 14/03/1991, ana@correo.cl');
          return true;
        }

        await agendar(sock, ctx, { ...datos, hora_elegida: h }, pac);
        return true;
      }

      case 'tipo': {
        if (op === 1) return pasoDias(sock, ctx, { ...datos, tipo: 'evaluacion' });
        if (op === 2) {
          // En ortodoncia el control de brackets tiene su propia duración
          const orto = /ortodoncia/iu.test(datos.especialidad || '');
          return pasoDias(sock, ctx, {
            ...datos, es_control: true,
            tipo: orto ? 'control ortodoncia' : 'control',
          });
        }
        await enviar(sock, jid, 'Responda 1 si es para revisarse algo, o 2 si es un control.');
        return true;
      }

      case 'datos': {
        // Lo que manda ahora se SUMA a lo que ya habia dado. Antes se volvia a
        // leer solo el ultimo mensaje y se perdia el RUT y el correo del primero.
        const nuevo = extraerDatos(texto);
        const antes = datos.parcial || {};
        // Un nombre COMPLETO ya dado no se sobreescribe: en el segundo mensaje
        // casi nunca viene el nombre, y lo que queda suelto no es un nombre.
        // Pero si solo había una palabra suelta, el nuevo mensaje puede
        // corregirla: si no, una palabra mal leída se quedaba pegada para
        // siempre y el paciente nunca lograba dar su nombre.
        const nombreFirme = Boolean(antes.nombre && antes.apellido);
        const junto = {
          nombre: (nombreFirme ? antes.nombre : nuevo.nombre || antes.nombre) || null,
          apellido: (nombreFirme ? antes.apellido : nuevo.apellido || antes.apellido) || null,
          // Estos si: si el paciente corrige el RUT, vale el nuevo.
          rut: nuevo.rut || antes.rut || null,
          fecha_nacimiento: nuevo.fecha_nacimiento || antes.fecha_nacimiento || null,
          email: nuevo.email || antes.email || null,
        };
        const faltan = loQueFalta(junto);

        if (faltan.length) {
          // Si el mensaje aportó un dato duro, no se le cuenta como intento
          // fallido: está cooperando, solo le falta una parte. El nombre no
          // cuenta, porque cualquier palabra suelta puede parecer un nombre.
          const avanzo = ['rut', 'fecha_nacimiento', 'email']
            .some((k) => junto[k] && !antes[k]);
          const intentos = avanzo ? (estado.intentos || 0) : (estado.intentos || 0) + 1;
          if (intentos >= 3) {
            await derivar(sock, ctx, 'El paciente no pudo entregar sus datos para agendar', texto);
            return true;
          }
          await guardar(jid, 'datos', { ...datos, parcial: junto }, intentos);
          await enviar(sock, jid, `Me falta ${faltan.join(', ')}. ` +
            (faltan.length === 1 ? '¿Me lo escribe, por favor?' : '¿Me los escribe en un mensaje, por favor?'));
          return true;
        }
        await agendar(sock, ctx, { ...datos, ...junto }, null);
        return true;
      }

      case 'confirmar_cual': {
        const c = (datos.citas || [])[op - 1];
        if (!c) { await enviar(sock, jid, 'Esa opción no está en la lista.'); return true; }
        const r = await rpc('bot_confirmar_cita', {
          p_telefono: ctx.telefono, p_cita_id: c.cita_id, p_jid: jid,
        });
        if (!r?.ok) return derivar(sock, ctx, `No se pudo confirmar: ${r?.motivo || 'error'}`, texto);
        await borrar(jid);
        await enviar(sock, jid,
          `¡Gracias! Su hora del ${r.etiqueta} con ${r.profesional} quedó confirmada. ` +
          'La esperamos 10 minutos antes, con su cédula.');
        await anotar(jid, 'confirmo', r.etiqueta, null);
        await auditar(sock,
          `✅ Confirmó su hora por WhatsApp\n${r.paciente}\n${r.etiqueta} · ${r.profesional}`);
        return true;
      }

      case 'recordatorio_no': {
        if (op === 1) return pasoMisCitas(sock, ctx, 'cambiar', texto);
        if (op === 2) return pasoMisCitas(sock, ctx, 'anular', texto);
        await enviar(sock, jid, 'Responda 1 para cambiarla o 2 para anularla.');
        return true;
      }

      case 'quien': {
        if (op === 9) {
          await derivar(sock, ctx,
            'Ninguna de las fichas del número es la suya: hay que registrarla o corregir el teléfono',
            texto);
          return true;
        }
        const f = (datos.fichas || [])[op - 1];
        if (!f) {
          await enviar(sock, jid, 'Esa opción no está en la lista. Responda con uno de los números.');
          return true;
        }
        const conRut = { ...datos, rut: f.rut, nombre_ficha: f.nombre };
        const pac = await rpc('bot_resolver_paciente', { p_telefono: ctx.telefono, p_rut: f.rut });
        if (!pac?.ok) {
          await derivar(sock, ctx, `No se pudo identificar la ficha de ${f.nombre}`, texto);
          return true;
        }

        if (datos.proposito === 'agendar' && datos.hora_elegida) {
          await agendar(sock, ctx, conRut, pac);
          return true;
        }

        const mis = await rpc('bot_mis_citas', { p_telefono: ctx.telefono, p_rut: f.rut });
        const citas = mis?.citas || [];
        if (!citas.length) {
          await enviar(sock, jid,
            `${f.nombre} no tiene horas agendadas por ahora.\n\n1 · Agendar una hora` + PIE_VOLVER);
          await guardar(jid, 'menu');
          return true;
        }

        // Solo queria saber cuando es: se le dice y se vuelve al menu
        if (datos.proposito === 'consultar') {
          const cierre = '\n\nLa esperamos 10 minutos antes, con su cédula.';
          await enviar(sock, jid, citas.length === 1
            ? `${f.nombre} tiene una hora el ${etiquetaCita(citas[0])}.${cierre}`
            : `${f.nombre} tiene ${citas.length} horas agendadas:\n\n` +
              citas.map((c) => `• ${etiquetaCita(c)}`).join('\n') + cierre);
          await guardar(jid, 'menu');
          return true;
        }

        const destino = datos.proposito === 'anular' ? 'anular_cual' : 'cambiar_cual';
        await guardar(jid, destino, { ...conRut, citas });
        await enviar(sock, jid,
          `Horas de ${f.nombre}. ¿Cuál quiere ${datos.proposito === 'anular' ? 'anular' : 'cambiar'}?\n\n` +
          listar(citas.map(etiquetaCita)) + PIE_VOLVER);
        return true;
      }

      case 'anular_cual': {
        const c = (datos.citas || [])[op - 1];
        if (!c) { await enviar(sock, jid, 'Esa opción no está en la lista.'); return true; }
        await guardar(jid, 'anular_confirmar', { ...datos, cita: c });
        await enviar(sock, jid,
          `¿Confirma que anulo su hora del ${etiquetaCita(c)}?\n\n1 · Sí, anúlela\n2 · No, déjela` + PIE_VOLVER);
        return true;
      }

      case 'anular_confirmar': {
        if (op === 2) { await enviar(sock, jid, 'Listo, su hora queda tal cual.'); await mostrarMenu(sock, ctx); return true; }
        if (op !== 1) { await enviar(sock, jid, 'Responda 1 para anular o 2 para dejarla.'); return true; }
        const r = await rpc('bot_cancelar', {
          p_telefono: ctx.telefono, p_cita_id: datos.cita.cita_id, p_rut: datos.rut || null,
        });
        if (r?.ok) {
          await borrar(jid);
          await enviar(sock, jid,
            `Listo, anulé su hora del ${r.anulada} hrs.\n\n1 · Agendar otra hora\n4 · Hablar con recepción`);
          await guardar(jid, 'menu');
          await anotar(jid, 'anulo', r.anulada, null);
          await auditar(sock, `❌ Hora anulada por el paciente vía bot\n${r.paciente}\n${r.anulada}`);
          return true;
        }
        if (r?.avisar_recepcion) {
          return derivar(sock, ctx, 'Quiere anular con menos de 4 horas de aviso', null, true);
        }
        return derivar(sock, ctx, `No se pudo anular: ${r?.motivo || 'error'}`, null);
      }

      case 'cambiar_cual': {
        const c = (datos.citas || [])[op - 1];
        if (!c) { await enviar(sock, jid, 'Esa opción no está en la lista.'); return true; }
        return pasoDiasCambio(sock, ctx, { ...datos, cita: c });
      }

      case 'cambiar_dia': {
        if (op === 8) {
          const desde = datos.ultima_fecha
            ? new Date(new Date(datos.ultima_fecha + 'T12:00:00Z').getTime() + 86400000)
                .toISOString().slice(0, 10)
            : null;
          return pasoDiasCambio(sock, ctx, datos, desde);
        }
        const d = (datos.dias || [])[op - 1];
        if (!d) { await enviar(sock, jid, 'Esa opción no está en la lista.'); return true; }
        return pasoHorasCambio(sock, ctx, { ...datos, fecha: d.fecha });
      }

      case 'cambiar_hora': {
        if (op === 7 && datos.hay_mas) {
          return pasoHorasCambio(sock, ctx, datos, (datos.pagina || 0) + 1);
        }
        if (op === 8) {
          // Vuelve a la MISMA página de fechas, no al principio
          return pasoDiasCambio(sock, ctx, datos, datos.desde_dias || null);
        }
        const h = (datos.horas || [])[op - 1];
        if (!h) {
          const porHora = opcionPorHora(texto, (datos.horas || []).map((x) => x.hora));
          if (porHora) return manejar(sock, ctx, String(porHora));
          if (horasPedidas(normalizar(texto)).length) {
            await enviar(sock, jid, 'A esa hora no me queda cupo. Estas son las que tengo:');
            return pasoHorasCambio(sock, ctx, datos, datos.pagina || 0);
          }
          await enviar(sock, jid, 'Esa hora no está en la lista.');
          return true;
        }
        const r = await rpc('bot_reagendar', {
          p_telefono: ctx.telefono,
          p_cita_id: datos.cita.cita_id,
          p_nueva_fecha: h.fecha,
          p_nueva_hora: h.hora,
          p_rut: datos.rut || null,
        });
        if (r?.ok) {
          await borrar(jid);
          await enviar(sock, jid,
            `Listo ✅ Su hora quedó cambiada al ${etiquetaHora(h)}.\nLa esperamos 10 minutos antes, con su cédula.`);
          await anotar(jid, 'cambio', `${r.antes} → ${r.ahora}`, null);
          await auditar(sock,
            `🔄 Hora movida por el bot\n${r.paciente}\nAntes: ${r.antes}\nAhora: ${r.ahora}`);
          return true;
        }
        if (/no está disponible|no esta disponible/i.test(String(r?.motivo || ''))) {
          await enviar(sock, jid, 'Esa hora se acaba de ocupar. Le muestro las que quedan.');
          return pasoHorasCambio(sock, ctx, datos, datos.pagina || 0);
        }
        return derivar(sock, ctx, `No se pudo cambiar la hora: ${r?.motivo || 'error'}`, null);
      }

      case 'ya_tiene': {
        if (op === 1) {
          const c = (datos.citas || [])[0];
          const h = datos.hora_elegida;
          // Esta función sí permite cambiar de profesional o de especialidad,
          // y hace las dos operaciones en una sola transacción.
          const r = await rpc('bot_cambiar_por_otra', {
            p_telefono: ctx.telefono,
            p_cita_vieja: c.cita_id,
            p_profesional_user_id: h.prof_id,
            p_nueva_fecha: h.fecha,
            p_nueva_hora: h.hora,
            p_rut: datos.rut || null,
            p_motivo: datos.urgencia ? 'URGENCIA — dolor (agendado por WhatsApp)'
              : (datos.especialidad || 'Consulta'),
          });
          if (r?.ok) {
            await borrar(jid);
            await enviar(sock, jid,
              `Listo ✅ Le dejé solo la nueva: ${etiquetaHora(h)}.\n` +
              'La anterior quedó liberada. La esperamos 10 minutos antes, con su cédula.');
            await anotar(jid, 'cambio', `${r.antes} → ${r.ahora}`, null);
            await auditar(sock,
              `🔄 Cambió su hora por otra (vía bot)\n${r.paciente}\n` +
              `Antes: ${r.antes} · ${r.antes_con}\nAhora: ${r.ahora} · ${r.ahora_con}`);
            return true;
          }
          if (r?.accion === 'CORREGIR_CON_EL_PACIENTE_NO_DERIVAR') {
            await enviar(sock, jid, 'Esa hora se acaba de ocupar. Le muestro las que quedan.');
            return datos.fecha
              ? pasoHorasDelDia(sock, ctx, datos, datos.pagina || 0)
              : pasoDias(sock, ctx, { especialidad: datos.especialidad, franja: datos.franja, profesional: datos.profesional });
          }
          return derivar(sock, ctx, `No se pudo cambiar la hora: ${r?.motivo || 'error'}`, null);
        }
        if (op === 2) {
          await agendar(sock, ctx, { ...datos, permitir_adicional: true }, null);
          return true;
        }
        await enviar(sock, jid, 'Responda 1 para cambiar la hora que ya tiene, o 2 para dejar las dos.');
        return true;
      }

      default: {
        await mostrarMenu(sock, ctx);
        return true;
      }
    }
  }

  return { manejar, mostrarMenu, derivar, registrarAviso, borrarFlujo: borrar };
}

module.exports = {
  crearMenu, extraerDatos, opcionElegida, enHorario, cuandoRespondemos, proximaApertura,
  MENU_PRINCIPAL,
  // para las pruebas
  opcionPorTexto, etiquetasDelPaso, extrasDelPaso, respuestaSiNo, esDespedida,
  primerNombre, saludoCon, pareceNombreDePersona, rutDelTexto,
  rutValido, rutConGuion, buscarFecha, loQueFalta,
  horasPedidas, opcionPorHora,
  esConfirmacion, esNegativa, esUrgencia, vieneLlegando, pideOtroServicio, pideHumano,
  pidePrecio,
};
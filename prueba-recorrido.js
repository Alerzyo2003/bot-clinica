// Recorre TODA la máquina de estados y prueba, en cada pantalla, cada número
// que el bot ofrece, cada número que NO ofrece, y una lista de respuestas
// basura. Sin internet, sin la base real y sin IA.  node prueba-recorrido.js
const { crearSesion } = require('./base-falsa.js');

const H = 'hola';
const PROFUNDIDAD = 7;

// Lo que la gente manda cuando no está apretando un número
const BASURA = [
  '', '   ', '\n', '.', '?', '¿?', '-', '0000', '99', '-1', '1.5', '١',
  '👍', '😊😊😊', 'a'.repeat(300), 'HOLA', 'si', 'no', 'ok', 'gracias',
  'xyzabc qwerty', 'null', 'undefined', 'NaN', '<script>alert(1)</script>',
  "'; drop table citas;--", '{"a":1}', '1 2 3', '1,2', '1-2', '00', '007',
  '+1', '1°', 'uno dos', 'cuanto sale', 'quien eres', 'me duele mucho',
  'hola?', 'aló', 'ahí', 'la primera', 'cualquiera', 'ninguna', 'volver',
  'otro dia', 'a las 10', '10:30', 'control', 'primera vez', 'mañana',
  'la proxima semana', 'con otro doctor', 'necesito hablar con alguien',
];

const NUMEROS = ['0','1','2','3','4','5','6','7','8','9'];

// Ojo: "Responda con el número de lo que necesita" es el texto del menú de
// bienvenida, NO un rechazo. Si entrara aquí, cualquier opción que vuelva al
// menú parecería un error y el recorrido se vuelve ruido.
const RECHAZO = /no está en la lista|Esa opción no existe|no está entre las|Esa hora no está|Responda 1 si es/i;
const NO_ENTENDIO = /Perdón, no entendí/i;
const ES_MENU = /En qué le puedo ayudar|número de lo que necesita/i;

function numerosOfrecidos(texto) {
  const n = [];
  for (const m of String(texto || '').matchAll(/^\s*(\d{1,2})\s*·/gmu)) n.push(Number(m[1]));
  return [...new Set(n)];
}

let fallas = 0;
let pruebas = 0;
const porFalla = new Map();

function falla(clave, msg, detalle) {
  fallas++;
  if (porFalla.has(clave)) { porFalla.set(clave, porFalla.get(clave) + 1); return; }
  porFalla.set(clave, 1);
  console.log(`\n✗ ${msg}`);
  if (detalle) console.log(String(detalle).split('\n').map((l) => '     ' + l).join('\n'));
}

async function probar(ses, estado, texto) {
  pruebas++;
  ses.volverA(estado);
  try {
    return { resp: await ses.decir(texto), paso: ses.paso() };
  } catch (e) {
    return { error: e };
  }
}

async function recorrer(op, etiqueta) {
  const vistos = new Set();
  let pantallas = 0;

  async function visitar(camino, profundidad) {
    const ses = crearSesion(op);
    let resp = await ses.decir(H);
    for (const m of camino) resp = await ses.decir(m);
    const paso = ses.paso();
    const ofrecidos = numerosOfrecidos(resp);

    const clave = `${paso}|${ofrecidos.join(',')}`;
    if (vistos.has(clave)) return;
    vistos.add(clave);
    pantallas++;
    const estado = ses.guardarEstado();
    if (paso !== 'datos' && paso !== '(sin flujo)') for (const texto of ['-1', 'opción -1', '(-2)', '− 1', '—1']) { const r = await probar(ses, estado, texto); if (r.error || r.paso !== paso || ses.guardarEstado() !== estado || !r.resp.includes('Esa no es una opción válida')) falla(`negativo:${clave}:${texto}`, `[${etiqueta}] negativo avanzó en ${paso}: ${texto}`, r.resp || r.error); }

    // ── 1. nunca contesta vacío ──
    if (!resp.trim()) {
      falla(`callado:${clave}`, `[${etiqueta}] se quedó callado en ${paso}`,
        `camino: ${JSON.stringify(camino)}`);
    }

    // ── 2. todo número ofrecido tiene que funcionar ──
    // Este es el error que más veces apareció en producción: ofrecer una
    // opción y después decir que no está en la lista.
    for (const n of ofrecidos) {
      const r = await probar(ses, estado, String(n));
      if (r.error) {
        falla(`revienta:${clave}:${n}`,
          `[${etiqueta}] la opción ${n} de ${paso} revienta`, r.error.stack);
      } else if (RECHAZO.test(r.resp) || NO_ENTENDIO.test(r.resp)) {
        falla(`ofrece-rechaza:${clave}:${n}`,
          `[${etiqueta}] ofreció la opción ${n} en ${paso} y después la rechazó`,
          `pantalla:\n${resp}\n\nrespuesta a "${n}":\n${r.resp}`);
      }
    }

    // ── 3. el 0 siempre vuelve al menú ──
    if (ofrecidos.includes(0)) {
      const r = await probar(ses, estado, '0');
      if (r.error || !ES_MENU.test(r.resp)) {
        falla(`cero:${clave}`, `[${etiqueta}] el 0 no volvió al menú desde ${paso}`,
          r.error ? r.error.stack : r.resp);
      }
    }

    // ── 4. un número que no ofreció: lo rechaza, pero contesta algo ──
    for (const n of NUMEROS) {
      if (ofrecidos.includes(Number(n))) continue;
      const r = await probar(ses, estado, n);
      if (r.error) {
        falla(`revienta-no:${clave}:${n}`,
          `[${etiqueta}] el ${n} (no ofrecido) revienta en ${paso}`, r.error.stack);
      } else if (!r.resp.trim()) {
        falla(`callado-no:${clave}:${n}`,
          `[${etiqueta}] el ${n} (no ofrecido) dejó al bot callado en ${paso}`,
          `pantalla:\n${resp}`);
      }
    }

    // ── 5. la basura nunca revienta ni lo deja callado ──
    for (const b of BASURA) {
      const r = await probar(ses, estado, b);
      if (r.error) {
        falla(`revienta-basura:${clave}`,
          `[${etiqueta}] revienta en ${paso} con ${JSON.stringify(b.slice(0, 40))}`,
          r.error.stack);
      } else if (!r.resp.trim()) {
        falla(`callado-basura:${clave}:${b.slice(0, 12)}`,
          `[${etiqueta}] se quedó callado en ${paso} con ${JSON.stringify(b.slice(0, 40))}`,
          `pantalla:\n${resp}`);
      }
    }

    // ── y seguir bajando por cada opción ──
    if (profundidad < PROFUNDIDAD) {
      for (const n of ofrecidos) {
        if (n === 0) continue;                 // el 0 solo vuelve al menú
        await visitar([...camino, String(n)], profundidad + 1);
      }
    }
  }

  await visitar([], 0);
  return pantallas;
}

(async () => {
  const escenarios = [
    [{ citas: true }, 'con horas agendadas'],
    [{ pacienteNuevo: true, citas: true }, 'paciente nuevo'],
    [{ conHistorial: true, citas: true }, 'con historial'],
    [{ agendaLarga: true, citas: true }, 'agenda larga'],
    [{ recordatorio: true, citas: true }, 'con recordatorio pendiente'],
    [{ citas: true, variasFichas: true }, 'varias fichas en el número'],
    [{}, 'sin horas agendadas'],
  ];
  // ── la base caída ──
  // Lo que importa no es si menu.js lanza una excepción, sino qué recibe la
  // persona. index.js pone una red alrededor, así que se mide con la red.
  const RPCS = [
    'bot_menu_especialidades', 'bot_menu_profesionales', 'bot_menu_todos',
    'bot_dias_disponibles', 'bot_horas_del_dia', 'bot_horas_de_profesional',
    'bot_proximas_horas', 'bot_duracion_min', 'bot_tipo_motivo',
    'bot_resolver_paciente', 'bot_agendar', 'bot_mis_citas', 'bot_cancelar',
    'bot_reagendar', 'bot_cambiar_por_otra', 'bot_confirmar_cita',
    'bot_situacion_recordatorio', 'bot_tiene_historial', 'bot_fichas_del_numero',
    'bot_profesional_por_texto', 'bot_registrar_evento',
    'bot_flujo_leer', 'bot_flujo_guardar', 'bot_flujo_borrar',
  ];
  const CAMINOS = [
    ['1'], ['1', '2'], ['1', '2', '1'], ['1', '2', '1', '1'],
    ['1', '2', '1', '1', '1'], ['2'], ['2', '1'], ['2', '1', '1'],
    ['3'], ['3', '1'], ['3', '1', '1'], ['4'], ['si'], ['no'],
  ];

  const degradan = new Set();
  for (const rpc of RPCS) {
    for (const camino of CAMINOS) {
      const ses = crearSesion({ citas: true, recordatorio: true, fallaRpc: rpc });
      let ultima = { texto: '', reventó: false };
      ultima = await ses.decirConRed(H);
      for (const m of camino) ultima = await ses.decirConRed(m);
      pruebas++;
      // Invariante: con la base caída el paciente SIEMPRE recibe algo
      if (!String(ultima.texto).trim()) {
        falla(`caida-callado:${rpc}`,
          `con ${rpc} caída el paciente se queda sin respuesta (camino ${JSON.stringify(camino)})`);
      }
      if (ultima.reventó) degradan.add(rpc);
    }
  }
  console.log(`base caída:                     ${RPCS.length} funciones × ${CAMINOS.length} caminos`);
  console.log(`  siguen atendiendo:            ${RPCS.length - degradan.size}`);
  console.log(`  caen en "problema técnico":   ${degradan.size}  (${[...degradan].join(', ') || '—'})`);

  // ── un parpadeo de la base no debe costar la conversación ──
  // Falla una sola llamada y se reintenta: el paciente no se tiene que enterar.
  // Camino que llega hasta el final, para que bot_agendar también se ejecute
  const HASTA_AGENDAR = ['1', '2', '1', '1', '1',
    'alexis romero 207910856 30/01/2002 ale@duocuc.cl'];
  const ESCRITURAS = ['bot_agendar', 'bot_cancelar', 'bot_reagendar',
    'bot_cambiar_por_otra', 'bot_confirmar_cita'];
  let pasajeras = 0;
  let usadas = 0;
  for (const rpc of RPCS) {
    const op = { pacienteNuevo: true, citas: true, fallaRpcUnaVez: rpc };
    const ses = crearSesion(op);
    let ultima = await ses.decirConRed(H);
    for (const m of HASTA_AGENDAR) ultima = await ses.decirConRed(m);
    pruebas++;
    // Si la bandera sigue puesta, esa función nunca se llamó en este camino:
    // no prueba nada y no se cuenta.
    if (op.fallaRpcUnaVez === rpc) continue;
    usadas++;
    if (!ultima.reventó) { pasajeras++; continue; }
    if (!ESCRITURAS.includes(rpc)) {
      falla(`pasajera:${rpc}`,
        `un fallo pasajero de ${rpc} le costó la conversación al paciente`);
    }
  }
  console.log(`fallo pasajero reintentado:     ${pasajeras}/${usadas} de las que se llegan a usar`);

  let total = 0;
  for (const [op, etiqueta] of escenarios) {
    const n = await recorrer(op, etiqueta);
    total += n;
    console.log(`${etiqueta.padEnd(28)} ${String(n).padStart(3)} pantallas`);
  }
  console.log(`\n${total} pantallas · ${pruebas} respuestas probadas`);
  if (fallas) {
    console.log(`\n${fallas} fallas en ${porFalla.size} casos distintos`);
  } else {
    console.log('Sin fallas');
  }
  process.exit(fallas ? 1 : 0);
})();
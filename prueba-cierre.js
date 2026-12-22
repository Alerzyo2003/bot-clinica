// Simula el ciclo caida -> reconexion y cuenta cuantos sockets quedan vivos.
const { makeEventBuffer } = require('@whiskeysockets/baileys');
const pino = require('pino');

let vivos = 0;
function socketFalso() {
  const ev = makeEventBuffer(pino({ level: 'silent' }));
  const s = { ev, vivo: true, end: async () => { s.vivo = false; vivos--; } };
  vivos++;
  return s;
}

async function cerrarSocket(s) {
  if (!s) return;
  for (const e of ['creds.update','connection.update','messages.upsert','messaging-history.set']) {
    try { s.ev.removeAllListeners(e); } catch (_) {}
  }
  try { await s.end(undefined); } catch (_) {}
}

(async () => {
  // ANTES: nunca se cerraba el viejo
  vivos = 0;
  let actual = null;
  for (let i = 0; i < 10; i++) actual = socketFalso();
  console.log('sin el arreglo, tras 10 reconexiones quedan vivos:', vivos);
  const antes = vivos;

  // DESPUES: se cierra antes de levantar otro
  vivos = 0;
  actual = null;
  for (let i = 0; i < 10; i++) { await cerrarSocket(actual); actual = socketFalso(); }
  console.log('con el arreglo,  tras 10 reconexiones quedan vivos:', vivos);

  if (antes === 10 && vivos === 1) console.log('\nOK: de 10 conexiones peleando por la sesion a 1');
  else { console.log('\nMAL'); process.exit(1); }
})();
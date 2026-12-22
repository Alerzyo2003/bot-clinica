// supabase.rpc() y .insert() NO tienen .catch: un .catch() pegado directamente
// revienta con "catch is not a function", y solo se nota cuando esa rama se
// ejecuta de verdad en producción. Esta prueba lee el código.
//   node prueba-supabase.js
const fs = require('fs');

// Desde la posición de 'supabase', devuelve la sentencia completa: hasta el
// primer ';' que esté FUERA de todo paréntesis. Así los ';' que van dentro de
// una función flecha, como en .then(({error}) => { ... }), no la cortan.
function sentenciaDesde(src, i) {
  let prof = 0;
  for (let j = i; j < src.length; j++) {
    const c = src[j];
    if (c === '(' || c === '{' || c === '[') prof++;
    else if (c === ')' || c === '}' || c === ']') prof--;
    else if (c === ';' && prof <= 0) return src.slice(i, j);
  }
  return src.slice(i);
}

let mal = 0;
for (const archivo of ['index.js', 'menu.js']) {
  const src = fs.readFileSync('./' + archivo, 'utf8');
  for (const m of src.matchAll(/\bsupabase\s*\./g)) {
    const expr = sentenciaDesde(src, m.index);
    const cat = expr.indexOf('.catch');
    if (cat < 0) continue;
    // .then(...).catch(...) sí es válido: .then devuelve una promesa de verdad
    if (expr.slice(0, cat).includes('.then')) continue;
    mal++;
    const linea = src.slice(0, m.index).split('\n').length;
    console.log(`✗ ${archivo}:${linea} — .catch() directo sobre una consulta de supabase`);
    console.log('   ' + expr.replace(/\s+/g, ' ').slice(0, 100) + '…');
  }
}

// Y que el supuesto siga siendo cierto en la versión instalada
try {
  const { createClient } = require('@supabase/supabase-js');
  const q = createClient('https://ejemplo.supabase.co', 'x').rpc('x', {});
  if (typeof q.catch === 'function') {
    console.log('ℹ️ Esta versión de supabase-js ya trae .catch; la prueba quedó de más.');
  } else if (typeof q.then !== 'function') {
    mal++; console.log('✗ rpc() ya no es ni thenable: hay que revisar cómo se usa.');
  } else {
    console.log('✔ Confirmado contra la librería instalada: rpc() no tiene .catch');
  }
} catch (_) { /* sin la librería, basta la revisión del código */ }

console.log(mal ? `\n${mal} problema(s)` : 'Ningún .catch() mal puesto');
process.exit(mal ? 1 : 0);
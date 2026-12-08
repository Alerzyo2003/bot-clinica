// Pruebas del lector de datos del paciente. Sin internet, base ni IA.
const M = require('./menu.js');
let ok = 0, mal = 0;

function t(texto, esperado) {
  const d = M.extraerDatos(texto);
  const malas = Object.keys(esperado).filter((k) => String(d[k]) !== String(esperado[k]));
  if (!malas.length) { ok++; return; }
  mal++;
  console.log(`✗ "${texto}"`);
  malas.forEach((k) => console.log(`   ${k}: ${JSON.stringify(d[k])}  (esperaba ${JSON.stringify(esperado[k])})`));
}

console.log('── el mensaje real de hoy ──');
t('alexis romero 207910856 30 de enero de 2002 y ale.romeroo@duocuc.cl',
  { nombre: 'alexis', apellido: 'romero', rut: '20791085-6',
    fecha_nacimiento: '2002-01-30', email: 'ale.romeroo@duocuc.cl', faltan: '' });

console.log('── RUT en todas sus formas ──');
t('Ana Soto 12.345.678-5 14/03/1991 ana@correo.cl', { rut: '12345678-5' });
t('Ana Soto 12345678-5 14/03/1991 ana@correo.cl', { rut: '12345678-5' });
t('Ana Soto 123456785 14/03/1991 ana@correo.cl', { rut: '12345678-5' });
t('Ana Soto 12 345 678 5 14/03/1991 ana@correo.cl', { rut: '12345678-5' });
t('Ana Soto 12.345.678-K 14/03/1991 ana@correo.cl', { rut: '12345678-K' });
t('Ana Soto 7.654.321-8 14/03/1991 ana@correo.cl', { rut: '7654321-8' });

console.log('── fechas en todas sus formas ──');
const F = { fecha_nacimiento: '2002-01-30' };
t('Alexis Romero 20791085-6 30/01/2002 a@b.cl', F);
t('Alexis Romero 20791085-6 30-01-2002 a@b.cl', F);
t('Alexis Romero 20791085-6 30.01.2002 a@b.cl', F);
t('Alexis Romero 20791085-6 30/1/2002 a@b.cl', F);
t('Alexis Romero 20791085-6 30 de enero de 2002 a@b.cl', F);
t('Alexis Romero 20791085-6 30 de enero del 2002 a@b.cl', F);
t('Alexis Romero 20791085-6 30 enero 2002 a@b.cl', F);
t('Alexis Romero 20791085-6 treinta de enero de 2002 a@b.cl', F);
t('Alexis Romero 20791085-6 treinta de enero del 2002 a@b.cl', F);
t('Alexis Romero 20791085-6 30/01/02 a@b.cl', F);
t('Ana Soto 12345678-5 5 de mayo de 1980 a@b.cl', { fecha_nacimiento: '1980-05-05' });
t('Ana Soto 12345678-5 primero de marzo de 1995 a@b.cl', { fecha_nacimiento: '1995-03-01' });
t('Ana Soto 12345678-5 veintitres de septiembre de 1988 a@b.cl', { fecha_nacimiento: '1988-09-23' });
t('Ana Soto 12345678-5 treinta y uno de diciembre de 1990 a@b.cl', { fecha_nacimiento: '1990-12-31' });
t('Ana Soto 12345678-5 15 de setiembre de 1975 a@b.cl', { fecha_nacimiento: '1975-09-15' });

console.log('── fechas imposibles: se piden de nuevo, no se inventan ──');
t('Ana Soto 12345678-5 30/02/1990 a@b.cl', { fecha_nacimiento: 'null' });
t('Ana Soto 12345678-5 45/13/1990 a@b.cl', { fecha_nacimiento: 'null' });
t('Ana Soto 12345678-5 30/01/2030 a@b.cl', { fecha_nacimiento: 'null' });
t('Ana Soto 12345678-5 30/01/1850 a@b.cl', { fecha_nacimiento: 'null' });

console.log('── el nombre no se confunde con el resto del mensaje ──');
t('te dije el treinta de enero del 2002', { nombre: 'null', fecha_nacimiento: '2002-01-30' });
t('soy Ana Soto, mi rut es 12345678-5, naci el 14/03/1991, mi correo es ana@correo.cl',
  { nombre: 'Ana', apellido: 'Soto' });
t('hola buenas tardes, José Pérez Muñoz 12345678-5 14/03/1991 jose@x.cl',
  { nombre: 'José', apellido: 'Pérez Muñoz' });
t('gracias, disculpe: Ana Soto 12345678-5 14/03/1991 ana@x.cl', { nombre: 'Ana', apellido: 'Soto' });

console.log('── respuestas que no son datos ──');
for (const x of ['no entiendo', 'que', 'como asi', 'cual rut?', '¿me pueden llamar?',
                 'no se', 'ya le mandé todo', 'pero si se los di', 'gracias',
                 'quiero hablar con alguien', 'no tengo correo']) {
  t(x, { nombre: 'null' });
}
t('no tengo correo, mi rut es 12345678-5', { nombre: 'null', rut: '12345678-5' });

console.log('── lo que falta, bien dicho ──');
t('Ana Soto', { faltan: 'su RUT,su fecha de nacimiento,un correo' });
t('12345678-5', { faltan: 'su nombre y apellido,su fecha de nacimiento,un correo' });
t('Ana Soto 12345678-5 ana@x.cl', { faltan: 'su fecha de nacimiento' });
t('', { faltan: 'su nombre y apellido,su RUT,su fecha de nacimiento,un correo' });

console.log('── digito verificador ──');
const rv = [['12345678-5', true], ['12345678-4', false], ['207910856', true],
            ['20791085-7', false], ['7654321-8', false], ['11111111-1', true]];
for (const [r, esp] of rv) {
  const got = M.rutValido(r);
  if (got === esp) ok++; else { mal++; console.log(`✗ rutValido("${r}") → ${got}, esperaba ${esp}`); }
}

console.log(`\n${ok} bien · ${mal} mal`);
process.exit(mal ? 1 : 0);
// Série dos vínculos SUS de enfermagem em estabelecimentos públicos por esfera de governo.
// Esfera pela natureza jurídica (Tabela de Natureza Jurídica 2021, CONCLA/IBGE, conferida em 13/12/2026;
// fontes/concla-natureza-juridica-2021.txt). Consórcios públicos (1210, 1228) ficam em "outra".
// Saída saidas/series/esfera_grupo.csv (comp, esfera, grupo, vinculos, etc40).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { grupo } from './grupo.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const ENTRADA = path.join(AQUI, 'saidas', 'agregado');
const FED = ['1015', '1040', '1074', '1104', '1139', '1163', '1252', '1287', '1317', '1341'];
const EST = ['1023', '1058', '1082', '1112', '1147', '1171', '1236', '1260', '1295', '1325'];
const MUN = ['1031', '1066', '1120', '1155', '1180', '1244', '1279', '1309', '1333'];
const esfera = (n) => FED.includes(n) ? 'federal' : EST.includes(n) ? 'estadual' : MUN.includes(n) ? 'municipal' : 'outra';
const out = [];
for (const f of fs.readdirSync(ENTRADA).filter((x) => /^\d{6}\.csv$/.test(x)).sort()) {
  const comp = f.slice(0, 6), a = {};
  for (const l of fs.readFileSync(path.join(ENTRADA, f), 'utf8').trim().split('\n').slice(1)) {
    const [, , vinc, profSus, , natJur, n, h] = l.split(',');
    if (profSus !== '1' || (natJur || '')[0] !== '1') continue;
    const e = esfera(natJur), g = grupo(vinc);
    for (const k of [`${e}|${g}`, `${e}|total`]) { a[k] ??= [0, 0]; a[k][0] += +n; a[k][1] += +h; }
  }
  for (const [k, [n, h]] of Object.entries(a)) { const [e, g] = k.split('|'); out.push(`${comp},${e},${g},${n},${(h / 40).toFixed(1)}`); }
}
fs.writeFileSync(path.join(AQUI, 'saidas', 'series', 'esfera_grupo.csv'), 'comp,esfera,grupo,vinculos,etc40\n' + out.join('\n') + '\n');
console.log('ok', out.length);

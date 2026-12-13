// Série por esfera de governo com a natureza jurídica de cada estabelecimento fixada no primeiro mês em que ele
// aparece com vínculos SUS de enfermagem.
// Entrada saidas/agregado_natjur/; saída saidas/series/esfera_fixa_grupo.csv (comp, esfera, grupo, vinculos)
// e saidas/series/esfera_mudancas.csv (vínculos por mês em estabelecimentos cuja esfera ou setor mudou).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const ENTRADA = path.join(AQUI, 'saidas', 'agregado_natjur');
const FED = ['1015', '1040', '1074', '1104', '1139', '1163', '1252', '1287', '1317', '1341'];
const EST = ['1023', '1058', '1082', '1112', '1147', '1171', '1236', '1260', '1295', '1325'];
const MUN = ['1031', '1066', '1120', '1155', '1180', '1244', '1279', '1309', '1333'];
const esfera = (n) => (n || '')[0] !== '1' ? 'nao_publica' : FED.includes(n) ? 'federal' : EST.includes(n) ? 'estadual' : MUN.includes(n) ? 'municipal' : 'outra';
const primeira = new Map(); const out = [], mud = [];
for (const f of fs.readdirSync(ENTRADA).filter((x) => /^\d{6}\.csv$/.test(x)).sort()) {
  const comp = f.slice(0, 6), a = {}; let mudou = 0, tot = 0;
  for (const l of fs.readFileSync(path.join(ENTRADA, f), 'utf8').trim().split('\n').slice(1)) {
    const [cnes, nat, g, n] = l.split(',');
    if (!primeira.has(cnes)) primeira.set(cnes, nat);
    const e0 = esfera(primeira.get(cnes)), e1 = esfera(nat); tot += +n; if (e0 !== e1) mudou += +n;
    for (const k of [`${e0}|${g}`, `${e0}|total`]) a[k] = (a[k] || 0) + +n;
  }
  for (const [k, n] of Object.entries(a)) { const [e, g] = k.split('|'); out.push(`${comp},${e},${g},${n}`); }
  mud.push(`${comp},${mudou},${tot}`);
}
fs.writeFileSync(path.join(AQUI, 'saidas', 'series', 'esfera_fixa_grupo.csv'), 'comp,esfera,grupo,vinculos\n' + out.join('\n') + '\n');
fs.writeFileSync(path.join(AQUI, 'saidas', 'series', 'esfera_mudancas.csv'), 'comp,vinculos_esfera_mudou,vinculos_sus\n' + mud.join('\n') + '\n');
console.log(mud.filter((l) => /^(202002|202205|202608)/.test(l)).join('\n'));

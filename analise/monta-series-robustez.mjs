// Séries para as análises de robustez.
// Lê saidas/agregado/AAAAMM.csv (agregados por UF, categoria, VINCULAC, PROF_SUS, TP_UNID, NAT_JUR).
// Saídas em saidas/series/:
//  natureza_grupo.csv  vínculos SUS por natureza jurídica do estabelecimento (1 pública, 2 empresarial, 3 sem fins lucrativos) e grupo
//  nao_sus_grupo.csv   vínculos sem atendimento SUS (PROF_SUS diferente de 1) por grupo, série controle
//  codigos_pre.csv     códigos genéricos do período pré, mês a mês, vínculos SUS
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { grupo } from './grupo.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const ENTRADA = path.join(AQUI, 'saidas', 'agregado');
const SAIDA = path.join(AQUI, 'saidas', 'series');
const NAT = { 1: 'publica', 2: 'empresarial', 3: 'sem_fins' };
const COD = ['010000', '010100', '010201', '010300', '010501', '010502', '010503', '010504', '020100', '080400', '080100', '080300'];
const nat = [], nsus = [], cod = [];
for (const f of fs.readdirSync(ENTRADA).filter((x) => /^\d{6}\.csv$/.test(x)).sort()) {
  const comp = f.slice(0, 6);
  const a = {}, b = {}, c = {};
  for (const l of fs.readFileSync(path.join(ENTRADA, f), 'utf8').trim().split('\n').slice(1)) {
    const [, , vinc, profSus, , natJur, n, h] = l.split(',');
    const g = grupo(vinc), nn = +n, hh = +h;
    if (profSus === '1') {
      const k = NAT[(natJur || '').slice(0, 1)] || 'outra';
      for (const kk of [`${k}|${g}`, `${k}|total`]) { a[kk] ??= [0, 0]; a[kk][0] += nn; a[kk][1] += hh; }
      if (COD.includes(vinc)) c[vinc] = (c[vinc] || 0) + nn;
    } else {
      for (const kk of [g, 'total']) { b[kk] ??= [0, 0]; b[kk][0] += nn; b[kk][1] += hh; }
    }
  }
  for (const [k, [n, h]] of Object.entries(a)) { const [nt, g] = k.split('|'); nat.push(`${comp},${nt},${g},${n},${(h / 40).toFixed(1)}`); }
  for (const [g, [n, h]] of Object.entries(b)) nsus.push(`${comp},${g},${n},${(h / 40).toFixed(1)}`);
  for (const k of COD) cod.push(`${comp},${k},${c[k] || 0}`);
}
fs.writeFileSync(path.join(SAIDA, 'natureza_grupo.csv'), 'comp,natureza,grupo,vinculos,etc40\n' + nat.join('\n') + '\n');
fs.writeFileSync(path.join(SAIDA, 'nao_sus_grupo.csv'), 'comp,grupo,vinculos,etc40\n' + nsus.join('\n') + '\n');
fs.writeFileSync(path.join(SAIDA, 'codigos_pre.csv'), 'comp,vinculac,vinculos\n' + cod.join('\n') + '\n');
console.log('ok', nat.length, nsus.length, cod.length);

// Monta as séries mensais do artigo a partir de saidas/agregado/AAAAMM.csv.
// Universo principal, vínculos com atendimento SUS (PROF_SUS = 1).
// Grupos de vínculo pela tabela oficial do TAB_CNES (fontes/NOTAS-FONTES.md).
// Saídas em saidas/series/: nacional por grupo e categoria, por região, e códigos sem grupo.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const ENTRADA = path.join(AQUI, 'saidas', 'agregado');
const SAIDA = path.join(AQUI, 'saidas', 'series');
fs.mkdirSync(SAIDA, { recursive: true });

export const grupo = (c) => {
  const m = c.slice(0, 2), t = c.slice(0, 4);
  if (t === '0101' || t === '0102' || t === '0104' || m === '10') return 'publico';
  if (t === '0100' || t === '0105') return 'celetista';
  if (t === '0103' || t === '0802') return 'temporario';
  if (t === '0801' || t === '0803' || t === '0804' || t === '0807') return 'intermediado'; // 0807 fora da tabela oficial, aparece desde 202208, ver NOTAS-FONTES
  if (m === '02' || m === '03' || m === '09' || t === '0805' || t === '0806' || c === '040200') return 'autonomo_informal';
  if (c === '040100' || c === '040300' || m === '05' || m === '06' || m === '07') return 'outros';
  return 'sem_grupo';
};
const GR = ['publico', 'celetista', 'temporario', 'intermediado', 'autonomo_informal', 'outros', 'sem_grupo'];
const CAT = ['enfermeiro', 'tecnico_enfermagem', 'auxiliar_enfermagem'];
const REG = { N: ['RO', 'AC', 'AM', 'RR', 'PA', 'AP', 'TO'], NE: ['MA', 'PI', 'CE', 'RN', 'PB', 'PE', 'AL', 'SE', 'BA'], SE: ['MG', 'ES', 'RJ', 'SP'], S: ['PR', 'SC', 'RS'], CO: ['MS', 'MT', 'GO', 'DF'] };
const regiao = (uf) => Object.keys(REG).find((r) => REG[r].includes(uf)) || '?';

const nac = [], reg = [], semGrupo = new Map(), susTot = [];
for (const f of fs.readdirSync(ENTRADA).filter((x) => /^\d{6}\.csv$/.test(x)).sort()) {
  const comp = f.slice(0, 6);
  const L = fs.readFileSync(path.join(ENTRADA, f), 'utf8').trim().split('\n').slice(1);
  const a = {}, r = {}; let sus = 0, todos = 0;
  for (const l of L) {
    const [uf, cat, vinc, profSus, , , n, h] = l.split(',');
    const nn = +n, hh = +h; todos += nn;
    if (profSus !== '1') continue;
    sus += nn;
    const g = grupo(vinc);
    if (g === 'sem_grupo') semGrupo.set(vinc, (semGrupo.get(vinc) || 0) + nn);
    for (const k of [`${cat}|${g}`, `todas|${g}`, `${cat}|total`, `todas|total`]) { a[k] ??= [0, 0]; a[k][0] += nn; a[k][1] += hh; }
    const kr = `${regiao(uf)}|${g}`; r[kr] ??= [0, 0]; r[kr][0] += nn; r[kr][1] += hh;
    const krt = `${regiao(uf)}|total`; r[krt] ??= [0, 0]; r[krt][0] += nn; r[krt][1] += hh;
  }
  susTot.push(`${comp},${todos},${sus}`);
  for (const [k, [n, h]] of Object.entries(a)) { const [cat, g] = k.split('|'); nac.push(`${comp},${cat},${g},${n},${(h / 40).toFixed(1)}`); }
  for (const [k, [n, h]] of Object.entries(r)) { const [rg, g] = k.split('|'); reg.push(`${comp},${rg},${g},${n},${(h / 40).toFixed(1)}`); }
}
fs.writeFileSync(path.join(SAIDA, 'nacional_grupo_categoria.csv'), 'comp,categoria,grupo,vinculos,etc40\n' + nac.join('\n') + '\n');
fs.writeFileSync(path.join(SAIDA, 'regiao_grupo.csv'), 'comp,regiao,grupo,vinculos,etc40\n' + reg.join('\n') + '\n');
fs.writeFileSync(path.join(SAIDA, 'universo_sus.csv'), 'comp,todos_vinculos,vinculos_sus\n' + susTot.join('\n') + '\n');
fs.writeFileSync(path.join(SAIDA, 'codigos_sem_grupo.csv'), 'vinculac,vinculos_acumulados\n' + [...semGrupo].map((x) => x.join(',')).join('\n') + '\n');
console.log('competencias', susTot.length, 'codigos sem grupo', semGrupo.size, [...semGrupo].slice(0, 10));

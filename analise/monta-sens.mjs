// Séries da parcela não protegida sob três definições, para a sensibilidade (universo PROF_SUS = 1).
// base: temporário, intermediado, autônomo e informal (grupo de monta-series.mjs)
// ampla: base mais o celetista contratado por OS, OSCIP, ONG, filantrópica ou rede privada (010501 a 010504)
// estrita: base menos o celetista intermediado (080400)
// terceirizado: canal da terceirização, grupo intermediado (principal)
// temp_aut: canal do temporário e do autônomo, grupos temporário e autônomo e informal (principal)
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
// mesma função de monta-series.mjs
const grupo = (c) => {
  const m = c.slice(0, 2), t = c.slice(0, 4);
  if (t === '0101' || t === '0102' || t === '0104' || m === '10') return 'publico';
  if (t === '0100' || t === '0105') return 'celetista';
  if (t === '0103' || t === '0802') return 'temporario';
  if (t === '0801' || t === '0803' || t === '0804' || t === '0807') return 'intermediado'; // 0807 fora da tabela oficial, aparece desde 202208, ver NOTAS-FONTES
  if (m === '02' || m === '03' || m === '09' || t === '0805' || t === '0806' || c === '040200') return 'autonomo_informal';
  if (c === '040100' || c === '040300' || m === '05' || m === '06' || m === '07') return 'outros';
  return 'sem_grupo';
};
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const E = path.join(AQUI, 'saidas', 'agregado');
const NP = new Set(['temporario', 'intermediado', 'autonomo_informal']);
const out = [];
for (const f of fs.readdirSync(E).filter((x) => /^\d{6}\.csv$/.test(x)).sort()) {
  const a = {};
  for (const l of fs.readFileSync(path.join(E, f), 'utf8').trim().split('\n').slice(1)) {
    const [, cat, v, ps, , , n, h] = l.split(','); if (ps !== '1') continue;
    const np = NP.has(grupo(v));
    const g = grupo(v);
    const def = { base: np, ampla: np || /^01050[1-4]$/.test(v), estrita: np && v !== '080400', terceirizado: g === 'intermediado', temp_aut: g === 'temporario' || g === 'autonomo_informal' };
    for (const c of [cat, 'todas']) for (const [d, x] of Object.entries(def)) {
      const k = `${c}|${d}`; a[k] ??= [0, 0, 0, 0]; a[k][0] += +n; a[k][1] += +h; if (x) { a[k][2] += +n; a[k][3] += +h; }
    }
  }
  for (const [k, [n, h, nn, hn]] of Object.entries(a)) { const [c, d] = k.split('|'); out.push(`${f.slice(0, 6)},${c},${d},${(100 * nn / n).toFixed(4)},${(100 * hn / h).toFixed(4)}`); }
}
fs.writeFileSync(path.join(AQUI, 'saidas', 'series', 'parcela_np_definicoes.csv'), 'comp,categoria,definicao,pp_vinc,pp_etc\n' + out.join('\n') + '\n');
console.log('linhas', out.length);

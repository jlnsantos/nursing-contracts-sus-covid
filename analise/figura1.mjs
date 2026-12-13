// Figura 1 do artigo (inglês, para a SSM). SVG 1600 x 1500 px, convertido em PNG pelo Edge headless.
// A, vínculos SUS de enfermagem por tipo de vínculo (milhares), jan/2018 a ago/2026.
// B e C, os dois canais de vínculo não protegido, parcela do total, observada e tendência anterior projetada.
// Paleta validada (dataviz/validate_palette.js): A slots 1 a 5; B e C usam a cor do mesmo tipo de vínculo no painel A.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const V = process.argv[2] || 'v1';
const nac = fs.readFileSync(path.join(AQUI, 'saidas/series/nacional_grupo_categoria.csv'), 'utf8').trim().split('\n').slice(1).map((l) => l.split(','));
const cf = fs.readFileSync(path.join(AQUI, 'saidas/its/contrafactual_parcela.csv'), 'utf8').trim().split('\n').slice(1).map((l) => l.replace(/"/g, '').split(','));
const comps = [...new Set(nac.map((r) => r[0]))].sort();
const idx = (c) => comps.indexOf(c);

const W = 1600, H = 1500;
const FONT = 'Arial, Helvetica, sans-serif', INK = '#1f1f1f', INK2 = '#5c5c5c', GRID = '#e3e3e3';
let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="${FONT}">\n<rect width="${W}" height="${H}" fill="#ffffff"/>\n`;
const txt = (X, Y, t, o = {}) => `<text x="${X}" y="${Y}" font-size="${o.fs || 26}" fill="${o.c || INK}" text-anchor="${o.a || 'start'}" font-weight="${o.w || 'normal'}">${t}</text>\n`;
const linha = (pts, cor, o = {}) => `<path d="${pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join('')}" fill="none" stroke="${cor}" stroke-width="${o.sw || 4}" stroke-linejoin="round" stroke-linecap="round"${o.dash ? ` stroke-dasharray="${o.dash}"` : ''}/>\n`;

// painel genérico: devolve as escalas x e y
function painel(left, top, w, h, ymin, ymax, passo, fmt, titulo, rotuloY, anos, rotuloEmerg) {
  const x = (i) => left + (i / (comps.length - 1)) * w;
  const y = (v) => top + h - ((v - ymin) / (ymax - ymin)) * h;
  const x0 = (x(idx('202003')) + x(idx('202002'))) / 2, x1 = (x(idx('202205')) + x(idx('202206'))) / 2;
  s += `<rect x="${x0}" y="${top}" width="${x1 - x0}" height="${h}" fill="#f1f1f1"/>\n`;
  for (let v = ymin; v <= ymax + 1e-9; v += passo) {
    s += `<line x1="${left}" x2="${left + w}" y1="${y(v)}" y2="${y(v)}" stroke="${GRID}" stroke-width="1.5"/>\n`;
    s += txt(left - 14, y(v) + 9, fmt(v), { a: 'end', c: INK2 });
  }
  for (const a of anos) {
    const i = idx(`${a}01`); s += `<line x1="${x(i)}" x2="${x(i)}" y1="${top + h}" y2="${top + h + 10}" stroke="${INK2}" stroke-width="1.5"/>\n`;
    s += txt(x(i), top + h + 42, a, { a: 'middle', c: INK2 });
  }
  s += `<line x1="${left}" x2="${left + w}" y1="${top + h}" y2="${top + h}" stroke="${INK2}" stroke-width="2"/>\n`;
  s += txt(left - 100, top - 44, titulo, { fs: 28, w: 'bold' });
  s += txt(left, top - 10, rotuloY, { fs: 24, c: INK2 });
  for (const [k, l] of rotuloEmerg.entries()) s += txt((x0 + x1) / 2, top + 32 + 28 * k, l, { a: 'middle', fs: 24, c: INK2 });
  return { x, y };
}

// Painel A
const GA = [['publico', 'Public servants', '#257de0'], ['celetista', 'Direct CLT employees', '#f47230'], ['temporario', 'Fixed-term contracts', '#00b894'], ['intermediado', 'Outsourced employees', '#f2a600'], ['autonomo_informal', 'Self-employed, cooperative and informal', '#ee7fac']];
const A = painel(130, 110, 1100, 470, 0, 560, 100, (v) => v, 'A. Nursing contracts in SUS services, by contract type', 'Thousands of contracts', [2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026], ['Public health emergency', '(Mar 2020 to May 2022)']);
const fins = [];
for (const [g, nome, cor] of GA) {
  const pts = comps.map((c) => { const r = nac.find((z) => z[0] === c && z[1] === 'todas' && z[2] === g); return [A.x(idx(c)), A.y(+r[3] / 1000)]; });
  s += linha(pts, cor); fins.push([pts.at(-1)[1], nome, cor, pts.at(-1)[0]]);
}
fins.sort((a, b) => a[0] - b[0]);
for (let i = 1; i < fins.length; i++) if (fins[i][0] - fins[i - 1][0] < 30) fins[i][0] = fins[i - 1][0] + 30;
for (const [yy, nome, cor, xx] of fins) { const [l1, l2] = nome.length > 26 ? [nome.slice(0, nome.indexOf(',') + 1), nome.slice(nome.indexOf(',') + 2)] : [nome, '']; s += `<rect x="${xx + 14}" y="${yy - 9}" width="18" height="18" rx="3" fill="${cor}"/>\n` + txt(xx + 40, yy + 9, l1, { fs: 24 }) + (l2 ? txt(xx + 40, yy + 39, l2, { fs: 24 }) : ''); }

// Painéis B e C, um canal cada, mesma escala em pontos percentuais (amplitude de 20 pp)
const PB = [
  ['terceirizado', 'B. Outsourcing channel', 'Per cent of SUS nursing contracts', '#f2a600', 5, 25, 130],
  ['temp_aut', 'C. Fixed-term and self-employed channel', 'Per cent of SUS nursing contracts', '#00b894', 15, 35, 900],
];
for (const [d, tit, ry, cor, ymin, ymax, left] of PB) {
  const P = painel(left, 830, 600, 470, ymin, ymax, 5, (v) => v + '%', tit, ry, [2018, 2020, 2022, 2024, 2026], ['Emergency']);
  const R = comps.map((c) => cf.find((z) => z[0] === c && z[1] === d));
  s += linha(R.map((r) => [P.x(idx(r[0])), P.y(+r[4])]).filter((p, i) => i >= idx('202002')), INK2, { sw: 3, dash: '10 8' });
  s += linha(R.map((r) => [P.x(idx(r[0])), P.y(+r[2])]), cor);
}
// legenda de traço
s += linha([[140, H - 55], [200, H - 55]], INK) + txt(212, H - 46, 'Observed', { fs: 24 });
s += linha([[380, H - 55], [440, H - 55]], INK2, { sw: 3, dash: '10 8' }) + txt(452, H - 46, 'Pre-pandemic trend projected from Mar 2020 (panels B and C)', { fs: 24 });
s += '</svg>\n';
const out = path.join(AQUI, 'saidas', 'figuras'); fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, `figura1-${V}.svg`), s);
console.log('ok', path.join(out, `figura1-${V}.svg`));

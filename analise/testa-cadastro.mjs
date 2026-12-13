// Teste da ressalva "cadastro não é exercício" com os agregados por estabelecimento (saidas/agregado_cnes).
// 1. Congelamento: parcela dos vínculos de cada grupo em estabelecimentos cuja linha inteira (contagens e horas
//    dos seis grupos) ficou idêntica nos últimos 12 meses. Cadastro esquecido tende a ficar parado.
// 2. Coortes de estabelecimento pela primeira competência em que aparecem com vínculo SUS de enfermagem:
//    antes (até fev/2020, censurado à esquerda em jan/2018), emergência (mar/2020 a mai/2022), depois.
// 3. Destino dos estabelecimentos que entraram na emergência: quantos seguem no cadastro em ago/2026.
// Saídas em saidas/cadastro/.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const E = path.join(AQUI, 'saidas', 'agregado_cnes');
const S = path.join(AQUI, 'saidas', 'cadastro'); fs.mkdirSync(S, { recursive: true });
const G = ['pub', 'clt', 'tmp', 'int', 'aut', 'out'];
const comps = fs.readdirSync(E).filter((x) => /^\d{6}\.csv$/.test(x)).map((x) => x.slice(0, 6)).sort();
if (comps.length !== 104) console.log('ATENCAO, competencias', comps.length);

const per = (c) => (c <= '202002' ? 'antes' : c <= '202205' ? 'emergencia' : 'depois');
const hist = new Map(); // cnes -> { first, last, assin: [] últimas 12 assinaturas }
const primeira = new Map();
const out1 = [], out2 = [];
let ultimo = null;
for (const c of comps) {
  const L = fs.readFileSync(path.join(E, `${c}.csv`), 'utf8').trim().split('\n').slice(1);
  const tot = Object.fromEntries(G.map((g) => [g, 0])), cong = Object.fromEntries(G.map((g) => [g, 0]));
  const coorte = {};
  const vivos = new Set();
  for (const l of L) {
    const p = l.split(','); const cnes = p[0];
    const v = p.slice(3).map(Number); // n_pub,h_pub,n_clt,...
    const assin = p.slice(3).join(',');
    vivos.add(cnes);
    if (!primeira.has(cnes)) primeira.set(cnes, c);
    let h = hist.get(cnes); if (!h) { h = { a: [] }; hist.set(cnes, h); }
    h.a.push(assin); if (h.a.length > 13) h.a.shift();
    const congelado = h.a.length === 13 && h.a.every((x) => x === assin);
    const co = per(primeira.get(cnes));
    coorte[co] ??= Object.fromEntries(G.map((g) => [g, 0]));
    G.forEach((g, i) => { const n = v[i * 2]; tot[g] += n; if (congelado) cong[g] += n; coorte[co][g] += n; });
  }
  // estabelecimento ausente no mês perde a sequência
  for (const [cnes, h] of hist) if (!vivos.has(cnes)) h.a = [];
  out1.push([c, ...G.map((g) => tot[g]), ...G.map((g) => cong[g])].join(','));
  for (const co of ['antes', 'emergencia', 'depois']) if (coorte[co]) out2.push([c, co, ...G.map((g) => coorte[co][g])].join(','));
  ultimo = { c, vivos };
}
fs.writeFileSync(path.join(S, 'congelamento.csv'), `comp,${G.map((g) => 'n_' + g).join(',')},${G.map((g) => 'cong_' + g).join(',')}\n` + out1.join('\n') + '\n');
fs.writeFileSync(path.join(S, 'coortes.csv'), `comp,coorte,${G.join(',')}\n` + out2.join('\n') + '\n');

// destino da coorte da emergência
const emerg = [...primeira].filter(([, c]) => per(c) === 'emergencia').map(([k]) => k);
const vivos26 = emerg.filter((k) => ultimo.vivos.has(k)).length;
const resumo = { competencias: comps.length, estab_total: primeira.size, estab_entraram_emergencia: emerg.length, desses_vivos_em_ago2026: vivos26 };
fs.writeFileSync(path.join(S, 'resumo.json'), JSON.stringify(resumo, null, 1));
console.log(resumo);

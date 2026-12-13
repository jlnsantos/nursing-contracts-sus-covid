// Agrega o PF de enfermagem (cópia processada, só leitura) por competência.
// Saída, um CSV por competência em saidas/agregado/AAAAMM.csv, com contagem de vínculos
// e soma de horas por UF, categoria, código VINCULAC bruto, PROF_SUS, TP_UNID e NAT_JUR.
// Nenhum microdado é gravado. Retomável, pula competências já feitas.
// Uso: node agrega-pf.mjs [AAAAMM_inicial] [AAAAMM_final]
import { parquetReadObjects } from 'hyparquet';
import { compressors } from 'hyparquet-compressors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = process.env.PF_DIR || 'data/pf_enfermagem';
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const SAIDA = path.join(AQUI, 'saidas', 'agregado');
fs.mkdirSync(SAIDA, { recursive: true });
const LOG = path.join(AQUI, 'saidas', 'agrega-pf.log');
const log = (s) => { const l = `${new Date().toISOString()} ${s}`; console.log(l); fs.appendFileSync(LOG, l + '\n'); };

const ini = process.argv[2] || '201801', fim = process.argv[3] || '202608';
const COLS = ['categoria_enfermagem', 'VINCULAC', 'PROF_SUS', 'TP_UNID', 'NAT_JUR', 'carga_horaria_total'];
const competencias = [];
for (let a = +ini.slice(0, 4); a <= +fim.slice(0, 4); a++)
  for (let m = 1; m <= 12; m++) { const c = `${a}${String(m).padStart(2, '0')}`; if (c >= ini && c <= fim) competencias.push(c); }

for (const c of competencias) {
  const destino = path.join(SAIDA, `${c}.csv`);
  if (fs.existsSync(destino)) continue;
  const dir = path.join(RAIZ, `ano=${c.slice(0, 4)}`, `mes=${c.slice(4)}`);
  if (!fs.existsSync(dir)) { log(`${c} sem pasta`); continue; }
  const ufs = fs.readdirSync(dir).filter((d) => d.startsWith('uf=')).map((d) => d.slice(3)).sort();
  const acc = new Map(); let linhas = 0; const t0 = Date.now();
  for (const uf of ufs) {
    const f = path.join(dir, `uf=${uf}`, `PF_${uf}_${c}.parquet`);
    if (!fs.existsSync(f)) { log(`${c} ${uf} sem arquivo`); continue; }
    const buf = fs.readFileSync(f);
    const file = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
    const rows = await parquetReadObjects({ file, compressors, columns: COLS });
    linhas += rows.length;
    for (const r of rows) {
      const k = [uf, r.categoria_enfermagem ?? '', String(r.VINCULAC ?? '').padStart(6, '0'), r.PROF_SUS ?? '', r.TP_UNID ?? '', r.NAT_JUR ?? ''].join(',');
      const h = Number(r.carga_horaria_total ?? 0) || 0;
      const v = acc.get(k); if (v) { v[0]++; v[1] += h; } else acc.set(k, [1, h]);
    }
  }
  const out = ['uf,categoria,vinculac,prof_sus,tp_unid,nat_jur,vinculos,horas'];
  for (const [k, [n, h]] of acc) out.push(`${k},${n},${h}`);
  fs.writeFileSync(destino + '.tmp', out.join('\n') + '\n'); fs.renameSync(destino + '.tmp', destino);
  log(`${c} ufs=${ufs.length} linhas=${linhas} celulas=${acc.size} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
log('fim');

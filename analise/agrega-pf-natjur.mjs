// Agrega o PF de enfermagem (só leitura, no Drive) por estabelecimento e natureza jurídica, só vínculos SUS.
// Serve para a sensibilidade com a natureza jurídica fixada no primeiro mês do estabelecimento.
// Saída, um CSV por competência em saidas/agregado_natjur/AAAAMM.csv (cnes, nat_jur, grupo, vinculos). Nenhum microdado é gravado.
// Uso: node agrega-pf-natjur.mjs [AAAAMM_inicial] [AAAAMM_final]
import { parquetReadObjects } from 'hyparquet';
import { compressors } from 'hyparquet-compressors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { grupo } from './grupo.mjs';

const RAIZ = process.env.PF_DIR || 'data/pf_enfermagem';
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const SAIDA = path.join(AQUI, 'saidas', 'agregado_natjur');
fs.mkdirSync(SAIDA, { recursive: true });
const LOG = path.join(AQUI, 'saidas', 'agrega-pf-natjur.log');
const log = (s) => { const l = `${new Date().toISOString()} ${s}`; console.log(l); fs.appendFileSync(LOG, l + '\n'); };
const ini = process.argv[2] || '201801', fim = process.argv[3] || '202608';
const COLS = ['CNES', 'VINCULAC', 'PROF_SUS', 'NAT_JUR'];
const competencias = [];
for (let a = +ini.slice(0, 4); a <= +fim.slice(0, 4); a++)
  for (let m = 1; m <= 12; m++) { const c = `${a}${String(m).padStart(2, '0')}`; if (c >= ini && c <= fim) competencias.push(c); }
for (const c of competencias) {
  const destino = path.join(SAIDA, `${c}.csv`);
  if (fs.existsSync(destino)) continue;
  const dir = path.join(RAIZ, `ano=${c.slice(0, 4)}`, `mes=${c.slice(4)}`);
  const ufs = fs.readdirSync(dir).filter((d) => d.startsWith('uf=')).map((d) => d.slice(3)).sort();
  const acc = new Map(); let n = 0; const t0 = Date.now();
  for (const uf of ufs) {
    const buf = fs.readFileSync(path.join(dir, `uf=${uf}`, `PF_${uf}_${c}.parquet`));
    const rows = await parquetReadObjects({ file: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), compressors, columns: COLS });
    for (const r of rows) {
      if (String(r.PROF_SUS ?? '') !== '1') continue; n++;
      const k = `${r.CNES},${r.NAT_JUR ?? ''},${grupo(String(r.VINCULAC ?? '').padStart(6, '0'))}`;
      acc.set(k, (acc.get(k) || 0) + 1);
    }
  }
  const out = ['cnes,nat_jur,grupo,vinculos'];
  for (const [k, v] of acc) out.push(`${k},${v}`);
  fs.writeFileSync(destino + '.tmp', out.join('\n') + '\n'); fs.renameSync(destino + '.tmp', destino);
  log(`${c} sus=${n} celulas=${acc.size} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
log('fim');

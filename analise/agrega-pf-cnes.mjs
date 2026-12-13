// Segunda passada pelo PF (cópia processada, só leitura), por estabelecimento, para testar se o estoque
// reflete exercício ou cadastro não atualizado. Universo PROF_SUS = 1.
// Saída, um CSV por competência em saidas/agregado_cnes/AAAAMM.csv, com CNES, UF, TP_UNID e,
// por grupo de vínculo, contagem e soma de horas. Nenhum dado de pessoa é gravado.
// Uso: node agrega-pf-cnes.mjs [AAAAMM_inicial] [AAAAMM_final]
import { parquetReadObjects } from 'hyparquet';
import { compressors } from 'hyparquet-compressors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = process.env.PF_DIR || 'data/pf_enfermagem';
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const SAIDA = path.join(AQUI, 'saidas', 'agregado_cnes');
fs.mkdirSync(SAIDA, { recursive: true });
const LOG = path.join(AQUI, 'saidas', 'agrega-pf-cnes.log');
const log = (s) => { const l = `${new Date().toISOString()} ${s}`; console.log(l); fs.appendFileSync(LOG, l + '\n'); };

const grupo = (c) => {
  const m = c.slice(0, 2), t = c.slice(0, 4);
  if (t === '0101' || t === '0102' || t === '0104' || m === '10') return 0; // publico
  if (t === '0100' || t === '0105') return 1; // celetista
  if (t === '0103' || t === '0802') return 2; // temporario
  if (t === '0801' || t === '0803' || t === '0804' || t === '0807') return 3; // intermediado
  if (m === '02' || m === '03' || m === '09' || t === '0805' || t === '0806' || c === '040200') return 4; // autonomo e informal
  return 5; // outros
};
const ini = process.argv[2] || '201801', fim = process.argv[3] || '202608';
const COLS = ['CNES', 'VINCULAC', 'PROF_SUS', 'TP_UNID', 'carga_horaria_total'];
const comps = [];
for (let a = +ini.slice(0, 4); a <= +fim.slice(0, 4); a++)
  for (let m = 1; m <= 12; m++) { const c = `${a}${String(m).padStart(2, '0')}`; if (c >= ini && c <= fim) comps.push(c); }

for (const c of comps) {
  const destino = path.join(SAIDA, `${c}.csv`);
  if (fs.existsSync(destino)) continue;
  const dir = path.join(RAIZ, `ano=${c.slice(0, 4)}`, `mes=${c.slice(4)}`);
  if (!fs.existsSync(dir)) { log(`${c} sem pasta`); continue; }
  const acc = new Map(); const t0 = Date.now(); let linhas = 0;
  for (const uf of fs.readdirSync(dir).filter((d) => d.startsWith('uf=')).map((d) => d.slice(3)).sort()) {
    const f = path.join(dir, `uf=${uf}`, `PF_${uf}_${c}.parquet`);
    if (!fs.existsSync(f)) { log(`${c} ${uf} sem arquivo`); continue; }
    const buf = fs.readFileSync(f);
    const rows = await parquetReadObjects({ file: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength), compressors, columns: COLS });
    for (const r of rows) {
      if (String(r.PROF_SUS) !== '1') continue;
      linhas++;
      const k = `${r.CNES},${uf},${r.TP_UNID ?? ''}`;
      let v = acc.get(k); if (!v) { v = new Array(12).fill(0); acc.set(k, v); }
      const g = grupo(String(r.VINCULAC ?? '').padStart(6, '0'));
      v[g * 2]++; v[g * 2 + 1] += Number(r.carga_horaria_total ?? 0) || 0;
    }
  }
  const out = ['cnes,uf,tp_unid,n_pub,h_pub,n_clt,h_clt,n_tmp,h_tmp,n_int,h_int,n_aut,h_aut,n_out,h_out'];
  for (const [k, v] of acc) out.push(`${k},${v.join(',')}`);
  fs.writeFileSync(destino + '.tmp', out.join('\n') + '\n'); fs.renameSync(destino + '.tmp', destino);
  log(`${c} linhas_sus=${linhas} estab=${acc.size} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
log('fim');

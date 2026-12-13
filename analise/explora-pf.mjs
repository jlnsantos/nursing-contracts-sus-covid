// Lê um PF (cópia processada, só leitura) e mostra colunas e distribuição do vínculo.
import { parquetReadObjects } from 'hyparquet';
import { compressors } from 'hyparquet-compressors';
import fs from 'node:fs';
const f = process.argv[2];
const buf = fs.readFileSync(f);
const file = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
const rows = await parquetReadObjects({ file, compressors });
console.log('linhas', rows.length); console.log('colunas', Object.keys(rows[0]).join(', '));
console.log('exemplo', JSON.stringify(rows[0],(k,v)=>typeof v==='bigint'?Number(v):v));
for (const v of ['VINCULAC','CBO','TP_UNID','PROF_SUS','PROFNSUS','categoria_enfermagem','NAT_JUR','VINCUL_C','VINCUL_A','VINCUL_N']) {
  if (!(v in rows[0])) continue;
  const t = {}; for (const r of rows) { const k = String(r[v]); t[k] = (t[k]||0)+1; }
  console.log('\n==', v); console.log(Object.entries(t).sort((a,b)=>b[1]-a[1]).slice(0,30).map(x=>x.join('\t')).join('\n'));
}

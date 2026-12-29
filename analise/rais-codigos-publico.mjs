// Códigos crus de tipo de vínculo na RAIS, empregador público, enfermagem ativa em 31/12, 2018 a 2025.
// Uso, node rais-codigos-publico.mjs ANO (um processo por ano); juntar depois em saidas/rais/rais_codigos_publico_2018_2025.csv.
// A ocupação 322225 (instrumentador cirúrgico) fica fora. Códigos conforme o Manual de Orientação da RAIS, anos anteriores, p. 26 e 27.
import fs from 'node:fs';
const {parquetMetadata,parquetReadObjects}=await import('hyparquet');const {compressors}=await import('hyparquet-compressors');
const ano=process.argv[2],dir=`${process.env.RAIS_DIR || 'data/rais'}/ano=${ano}`;
const CAT=new Set(['enfermeiro','tecnico_enfermagem','auxiliar_enfermagem']);const acha=(n,c)=>c.find(x=>n.includes(x));const acc={};
for(const f of fs.readdirSync(dir).filter(x=>x.endsWith('.parquet'))){const b=fs.readFileSync(`${dir}/${f}`);const ab=b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);const n=parquetMetadata(ab).schema.map(s=>s.name);
const A=acha(n,['vinculo_ativo_31_12','ind_vinculo_ativo_31_12_codigo','ind_vinculo_ativo_31_12']),N=acha(n,['natureza_juridica','natureza_juridica_codigo']),T=acha(n,['tipo_vinculo','tipo_vinculo_codigo']);
for(const r of await parquetReadObjects({file:ab,compressors,columns:[A,N,T,'categoria_enfermagem','cbo_padronizada']})){if(!CAT.has(r.categoria_enfermagem)||String(r.cbo_padronizada).trim()==='322225')continue;if(String(Number(String(r[A]??'').trim()))!=='1'||String(r[N]??'').trim()[0]!=='1')continue;const t=String(Number(String(r[T]??'').trim()));acc[t]=(acc[t]||0)+1}}
fs.writeFileSync(`saidas/rais/raiscod_${ano}.csv`,Object.entries(acc).sort((a,b)=>b[1]-a[1]).map(([t,n])=>`${ano},${t},${n}`).join('\n')+'\n');

// Estoque de vínculos de enfermagem ativos em 31/12 na RAIS (cópia processada, só leitura), 2018 a 2025,
// por natureza jurídica do empregador, tipo de vínculo e categoria. Serve de contraprova externa ao CNES:
// a RAIS registra desligamento, então temporário encerrado não fica no estoque.
// Saída, saidas/rais/rais_dez.csv (ano, categoria, natureza, vinculo, n).
import { parquetMetadata, parquetReadObjects } from 'hyparquet';
import { compressors } from 'hyparquet-compressors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const R = process.env.RAIS_DIR || 'data/rais';
const AQUI = path.dirname(fileURLToPath(import.meta.url));
const SAIDA = path.join(AQUI, 'saidas', 'rais'); fs.mkdirSync(SAIDA, { recursive: true });
const CAT = new Set(['enfermeiro', 'tecnico_enfermagem', 'auxiliar_enfermagem']);

const FED = new Set(['1015', '1040', '1074', '1104', '1139', '1163', '1252']);
const EST = new Set(['1023', '1058', '1082', '1112', '1147', '1171', '1236', '1260']);
const MUN = new Set(['1031', '1066', '1120', '1155', '1180', '1244', '1279']);
function natureza(c) {
  c = String(c ?? '').trim();
  if (FED.has(c) || EST.has(c) || MUN.has(c) || c[0] === '1') return 'publico';
  if (c === '2011' || c === '2038') return 'estatal';
  if (c[0] === '2') return 'privado_lucrativo';
  if (c[0] === '3') return 'sem_fins_lucrativos';
  return 'outros';
}
function vinculo(t) {
  t = String(Number(String(t ?? '').trim()));
  if (['30', '31'].includes(t)) return 'estatutario';
  if (['10', '15', '20', '25', '60', '65', '70', '75', '95'].includes(t)) return 'clt';
  if (['35', '90', '96', '97'].includes(t)) return 'temporario_publico';
  return 'outros';
}
const acha = (nomes, cands) => cands.find((c) => nomes.includes(c));

const acc = new Map();
for (let ano = 2018; ano <= 2025; ano++) {
  const dir = `${R}/ano=${ano}`;
  if (!fs.existsSync(dir)) { console.log(ano, 'sem pasta'); continue; }
  let lidos = 0, ativos = 0;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.parquet'))) {
    const b = fs.readFileSync(`${dir}/${f}`); const ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
    const nomes = parquetMetadata(ab).schema.map((s) => s.name);
    const C = {
      ativo: acha(nomes, ['vinculo_ativo_31_12', 'ind_vinculo_ativo_31_12_codigo', 'ind_vinculo_ativo_31_12']),
      nat: acha(nomes, ['natureza_juridica', 'natureza_juridica_codigo']),
      tv: acha(nomes, ['tipo_vinculo', 'tipo_vinculo_codigo']),
    };
    if (!C.ativo || !C.nat || !C.tv) { console.log(ano, f, 'coluna faltando', JSON.stringify(C)); continue; }
    const rows = await parquetReadObjects({ file: ab, compressors, columns: [C.ativo, C.nat, C.tv, 'categoria_enfermagem', 'cbo_padronizada'] });
    for (const r of rows) {
      lidos++;
      const cat = r.categoria_enfermagem;
      if (!CAT.has(cat)) continue;
      if (String(r.cbo_padronizada).trim() === '322225') continue; // instrumentador fora
      if (String(Number(String(r[C.ativo] ?? '').trim())) !== '1') continue;
      ativos++;
      const k = `${ano},${cat},${natureza(r[C.nat])},${vinculo(r[C.tv])}`;
      acc.set(k, (acc.get(k) || 0) + 1);
    }
  }
  console.log(ano, 'linhas', lidos, 'ativos_31_12', ativos);
}
fs.writeFileSync(path.join(SAIDA, 'rais_dez.csv'), 'ano,categoria,natureza,vinculo,n\n' + [...acc].map(([k, n]) => `${k},${n}`).join('\n') + '\n');
console.log('fim');

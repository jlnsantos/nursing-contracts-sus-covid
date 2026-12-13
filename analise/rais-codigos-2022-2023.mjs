// Contraprova do eSocial: códigos crus de tipo de vínculo, empregador público, enfermagem ativa em 31/12, 2021 a 2024.
import { parquetMetadata, parquetReadObjects } from 'hyparquet';
import { compressors } from 'hyparquet-compressors';
import fs from 'node:fs';
const R = process.env.RAIS_DIR || 'data/rais';
const CAT = new Set(['enfermeiro', 'tecnico_enfermagem', 'auxiliar_enfermagem']);
const acha = (n, c) => c.find((x) => n.includes(x));
const out = ['ano,tipo_vinculo,n'];
for (const ano of [2021, 2022, 2023, 2024]) {
  const acc = new Map(); const dir = `${R}/ano=${ano}`;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.parquet'))) {
    const b = fs.readFileSync(`${dir}/${f}`); const ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
    const nomes = parquetMetadata(ab).schema.map((s) => s.name);
    const A = acha(nomes, ['vinculo_ativo_31_12', 'ind_vinculo_ativo_31_12_codigo']), N = acha(nomes, ['natureza_juridica', 'natureza_juridica_codigo']), T = acha(nomes, ['tipo_vinculo', 'tipo_vinculo_codigo']);
    for (const r of await parquetReadObjects({ file: ab, compressors, columns: [A, N, T, 'categoria_enfermagem', 'cbo_padronizada'] })) {
      if (!CAT.has(r.categoria_enfermagem) || String(r.cbo_padronizada).trim() === '322225') continue;
      if (String(Number(String(r[A] ?? '').trim())) !== '1' || String(r[N] ?? '').trim()[0] !== '1') continue;
      const t = String(Number(String(r[T] ?? '').trim())); acc.set(t, (acc.get(t) || 0) + 1);
    }
  }
  for (const [t, n] of [...acc].sort((a, b) => b[1] - a[1])) out.push(`${ano},${t},${n}`);
}
fs.writeFileSync('saidas/rais/rais_codigos_publico_2021_2024.csv', out.join('\n') + '\n');
console.log(out.join('\n'));

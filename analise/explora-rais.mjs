import { parquetMetadata, parquetReadObjects } from 'hyparquet';
import { compressors } from 'hyparquet-compressors';
import fs from 'node:fs';
const f = process.argv[2];
const b = fs.readFileSync(f); const ab = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
const md = parquetMetadata(ab);
console.log('linhas', Number(md.num_rows)); console.log(md.schema.map(s => s.name).join(' | '));
const rows = await parquetReadObjects({ file: ab, compressors, rowEnd: 3 });
console.log(JSON.stringify(rows, (k, v) => typeof v === 'bigint' ? Number(v) : v, 1).slice(0, 2500));

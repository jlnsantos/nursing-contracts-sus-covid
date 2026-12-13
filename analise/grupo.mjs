// Classificação dos códigos VINCULAC em grupos, a mesma de monta-series.mjs.
export const grupo = (c) => {
  const m = c.slice(0, 2), t = c.slice(0, 4);
  if (t === '0101' || t === '0102' || t === '0104' || m === '10') return 'publico';
  if (t === '0100' || t === '0105') return 'celetista';
  if (t === '0103' || t === '0802') return 'temporario';
  if (t === '0801' || t === '0803' || t === '0804' || t === '0807') return 'intermediado'; // 0807 fora da tabela oficial, aparece desde 202208, ver NOTAS-FONTES
  if (m === '02' || m === '03' || m === '09' || t === '0805' || t === '0806' || c === '040200') return 'autonomo_informal';
  if (c === '040100' || c === '040300' || m === '05' || m === '06' || m === '07') return 'outros';
  return 'sem_grupo';
};

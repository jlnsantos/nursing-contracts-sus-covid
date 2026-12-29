# Nursing contracts in services providing care to Brazil's Unified Health System, January 2018 to August 2026

Replication code and aggregated data for the manuscript "A lasting rise in temporary nursing employment after the COVID-19 emergency in Brazil's Unified Health System".

The repository contains no record of individual professionals. All files are counts and sums of weekly hours aggregated from public registry files. Code comments and some folder and file names are in Portuguese.

## Data sources

- **CNES professionals file (PF).** Monthly files of the National Registry of Health Establishments (Cadastro Nacional de Estabelecimentos de Saúde), one per federative unit and month, distributed by DATASUS, Ministry of Health. The analysis read a processed copy of these files restricted to nursing occupations (Brazilian Classification of Occupations family 2235 and codes 322205, 322210, 322215, 322220, 322225, 322230, 322235, 322245 and 322250) and keeping the original fields, stored as Parquet in `ano=YYYY/mes=MM/uf=XX/PF_XX_YYYYMM.parquet`. Fields used: CNES, VINCULAC, PROF_SUS, HORAOUTR, HORAHOSP, HORA_AMB, TP_UNID, NAT_JUR and the occupation code. The processed copy is not included. It can be rebuilt from the public DATASUS files by keeping the rows with the occupation codes above.
- **Contract code table.** `fontes/VINCULO-tabcnes-2026-12-09.csv`, exported from `VINCULO.dbf` of the CNES tabulation files (TAB_CNES) distributed by DATASUS. Table S1 of the manuscript lists the group assigned to each code.
- **RAIS.** Annual Social Information Report (Relação Anual de Informações Sociais), Ministry of Labour and Employment, used only for an external check of the nursing contracts with public employers active on 31 December, 2018 to 2025. The counts are kept by contract type of the RAIS guidance manual.

## Folder structure

- `analise/` scripts, run with this folder as the working directory.
- `analise/saidas/agregado/` one CSV per month (`YYYYMM.csv`) with contracts and summed weekly hours by federative unit, nursing category, raw contract code (VINCULAC), SUS care flag (PROF_SUS), establishment type (TP_UNID) and legal nature (NAT_JUR). All series and models start from these files.
- `analise/saidas/agregado_cnes/` one CSV per month with contracts and weekly hours by establishment (public CNES code) and contract group, SUS care only, used for the registry checks.
- `analise/saidas/agregado_natjur/` one CSV per month with SUS nursing contracts by establishment (public CNES code), legal nature and contract group, used for the analysis with the legal nature fixed at each establishment's first month.

This repository omits the three folders of monthly aggregates above (`agregado`, `agregado_cnes` and `agregado_natjur`, about 720 MB) because of their size. They are part of the archived version of this package, and `agrega-pf.mjs`, `agrega-pf-cnes.mjs` and `agrega-pf-natjur.mjs` rebuild them from the public CNES files. All series and model estimates derived from them are included here.
- `analise/saidas/series/` monthly national series used in the models.
- `analise/saidas/its/` model estimates and residual diagnostics.
- `analise/saidas/cadastro/` and `analise/saidas/rais/` results of the registry checks.
- `analise/saidas/figuras/` Figure 1 (SVG and PNG).

## Software

Node.js 24 (tested with 24.18.0) with `hyparquet` 1.35.1 and `hyparquet-compressors` 1.1.5 (`npm install` in this folder), and R 4.5.2 with the `sandwich`, `nlme` and `MASS` packages.

## Order of execution

Steps 1 and 5 need the processed Parquet files. Set `PF_DIR` to the folder of the processed CNES copy and `RAIS_DIR` to the folder of the RAIS files. All other steps run from the aggregated files included here.

1. `node agrega-pf.mjs` aggregates the monthly CNES files into `saidas/agregado/`.
2. `node monta-series.mjs`, `node monta-sens.mjs` and `node monta-series-robustez.mjs` build the national series in `saidas/series/`, and `node monta-series-esfera.mjs` builds the series of public establishments by level of government, using the legal nature codes listed in `fontes/concla-natureza-juridica-2021.txt`. `node agrega-pf-natjur.mjs` aggregates SUS nursing contracts by establishment and legal nature into `saidas/agregado_natjur/`, and `node monta-series-esfera-fixa.mjs` builds the same series with the legal nature of each establishment fixed at its first month. `grupo.mjs` holds the classification of contract codes into groups.
3. `Rscript its-vinculos.R`, `Rscript its-sens.R`, `Rscript its-robustez.R` and `Rscript contrafactual.R` fit the segmented interrupted time series models (ordinary least squares with calendar month indicators and Newey-West standard errors with six lags; sensitivity and robustness specifications) and write `saidas/its/`; `Rscript its-esfera-regiao.R` fits the same model by level of government and by region, `Rscript its-esfera-regiao-sens.R` repeats it under alternative specifications, `Rscript its-componentes.R` models the components of each channel and the net growth during the emergency, and `Rscript parcelas-observadas.R` compares the observed monthly shares before and after the emergency, with no projection.
4. `node agrega-pf-cnes.mjs` and `node testa-cadastro.mjs` produce the establishment-level aggregates and the registry checks.
5. `node rais-codigos-publico.mjs YEAR`, run once per year, counts the RAIS contracts by contract type. The yearly files joined together are `saidas/rais/rais_codigos_publico_2018_2025.csv`.
6. `node figura1.mjs` draws Figure 1 as SVG.

`explora-pf.mjs` only lists the columns and code distributions of one file.

## Outputs and tables of the manuscript

| Output | Tables of the manuscript |
|---|---|
| its_vinculos.csv | Table 2 |
| its_sensibilidade.csv | Table S3 |
| its_robustez.csv | Tables 3, S4 and S6 |
| its_esfera_regiao.csv, its_esfera_regiao_sens.csv | Tables 3 and S2 |
| its_componentes.csv, crescimento_emergencia.csv, parcelas_observadas.csv | Table S8 |
| contrafactual_parcela.csv | Figure 1 |
| cadastro/*.csv, rais/rais_codigos_publico_2018_2025.csv | Table S5 |
| series/codigos_pre.csv | Table S7 |

## Terms in the files

comp is the month (YYYYMM), vinculos the number of contracts and etc40 the full-time equivalents (weekly hours divided by 40). Contract groups are publico (public servants), celetista (direct CLT employees), temporario (fixed-term), intermediado (outsourced), autonomo_informal (self-employed, cooperative and informal) and outros (other). In the shares, terceirizado is the outsourcing channel, temp_aut the fixed-term and self-employed channel, base the two together and estrita the same with outsourced CLT employees counted as standard. In the estimates, incl_antes, incl_emerg and incl_depois are the monthly slopes before, during and after the emergency, excesso_mai22 and excesso_ago26 the distances from the projected trend in May 2022 and August 2026, est the estimate and li and ls the limits of the 95% confidence interval, or of the 95% prediction interval in the rows with intervalo_predicao. The scenario antes_2019 starts the pre-pandemic period in January 2019 and keeps 14 months. In parcelas_observadas.csv, max_antes is the highest monthly share before the emergency and meses_acima the number of later months above it. In rais_codigos_publico_2018_2025.csv, ano is the year, tipo_vinculo the contract type of the RAIS manual and n the nursing contracts with public employers active on 31 December.

## Definitions

Contract groups: public servants and direct CLT employees (standard employment); fixed-term contracts; outsourced employees; self-employed, cooperative and informal work; other contracts (residency, internship, grants, ownership). Channels of non-standard employment: outsourcing (outsourced employees) and fixed-term and self-employed (fixed-term plus self-employed, cooperative and informal). Periods: before the emergency January 2018 to February 2020, emergency March 2020 to May 2022, after the emergency June 2022 to August 2026. Full-time equivalents are summed weekly hours divided by 40.

## Licence

Code under the MIT licence. Aggregated data under CC BY 4.0.

# Checagem descritiva posterior aos modelos. Compara a parcela observada de cada mes depois da emergencia
# com a maior parcela mensal antes dela (jan/2018 a fev/2020). Nao usa projecao nem teste estatistico.
# Rodar em analise/. Saida em saidas/its/parcelas_observadas.csv
d <- read.csv("saidas/series/nacional_grupo_categoria.csv", colClasses = c(comp = "character"))
d <- d[d$categoria == "todas", ]
x <- xtabs(vinculos ~ comp + grupo, data = d)
stopifnot(nrow(x) == 104)
s <- 100 * cbind(temp_aut = x[, "temporario"] + x[, "autonomo_informal"], temporario = x[, "temporario"], terceirizado = x[, "intermediado"]) / x[, "total"]
m <- rownames(x); antes <- m <= "202002"; depois <- m >= "202206"
r <- data.frame(serie = colnames(s), max_antes = apply(s[antes, ], 2, max), min_depois = apply(s[depois, ], 2, min), max_depois = apply(s[depois, ], 2, max),
                meses_depois = sum(depois), meses_acima = sapply(colnames(s), function(k) sum(s[depois, k] > max(s[antes, k]))))
write.csv(r, "saidas/its/parcelas_observadas.csv", row.names = FALSE); print(r, row.names = FALSE)

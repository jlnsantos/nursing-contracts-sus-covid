# Serie temporal interrompida dos vinculos de enfermagem com atendimento SUS, jan/2018 a ago/2026.
# Periodos: antes (jan/2018 a fev/2020), emergencia (mar/2020 a mai/2022, ESPIN), depois (jun/2022 a ago/2026).
# Desfechos por grupo de vinculo e categoria: estoque mensal (milhares de vinculos) e ETC40 (milhares),
# e parcela de vinculos nao protegidos (temporario, intermediado, autonomo e informal).
# Erros de Newey-West (lag 6), dummies de mes.
# Contrafactual: tendencia do periodo antes, com sazonalidade, projetada ate mai/2022 e ago/2026.
.libPaths(c(Sys.getenv("R_LIBS_USER"), .libPaths()))
suppressMessages({ library(sandwich) })
# Run with the working directory set to analise/
d0 <- read.csv("saidas/series/nacional_grupo_categoria.csv", colClasses = c(comp = "character"))
d0$ano <- as.integer(substr(d0$comp, 1, 4)); d0$mes <- as.integer(substr(d0$comp, 5, 6))
d0$t <- (d0$ano - 2018) * 12 + d0$mes
TE <- 27; TP <- 54  # mar/2020 e jun/2022
d0$e <- as.integer(d0$t >= TE); d0$p <- as.integer(d0$t >= TP)
d0$te <- pmax(0, d0$t - TE); d0$tp <- pmax(0, d0$t - TP)  # Xiao et al. 2021, zero no primeiro mes de cada periodo
d0$fmes <- factor(d0$mes)
d0$mil <- d0$vinculos / 1000; d0$etc <- d0$etc40 / 1000

ajusta <- function(dd, y) {
  m <- lm(as.formula(paste(y, "~ t + e + te + p + tp + fmes")), data = dd)
  V <- NeweyWest(m, lag = 6, prewhite = FALSE)
  k <- c("t", "e", "te", "p", "tp"); b <- coef(m)[k]; Vk <- V[k, k]
  gl <- df.residual(m); q <- qt(0.975, gl)
  L <- rbind(
    incl_antes = c(1, 0, 0, 0, 0),
    incl_emerg = c(1, 0, 1, 0, 0),
    incl_depois = c(1, 0, 1, 0, 1),
    mud_incl_emerg = c(0, 0, 1, 0, 0),
    mud_incl_depois = c(0, 0, 0, 0, 1),
    degrau_emerg = c(0, 1, 0, 0, 0),
    degrau_depois = c(0, 0, 0, 1, 0),
    # distancia da tendencia anterior no fim da emergencia (t = 53, mai/2022)
    excesso_mai22 = c(0, 1, 53 - TE, 0, 0),
    # distancia da tendencia anterior em ago/2026 (t = 104)
    excesso_ago26 = c(0, 1, 104 - TE, 1, 104 - TP))
  colnames(L) <- k
  est <- as.vector(L %*% b); ep <- sqrt(diag(L %*% Vk %*% t(L)))
  data.frame(termo = rownames(L), est = est, ep = ep, li = est - q * ep, ls = est + q * ep, p = 2 * pt(-abs(est / ep), gl))
}

GR <- c("total", "publico", "celetista", "temporario", "intermediado", "autonomo_informal")
out <- list()
for (cat in c("todas", "enfermeiro", "tecnico_enfermagem", "auxiliar_enfermagem")) for (g in GR) for (y in c("mil", "etc")) {
  dd <- d0[d0$categoria == cat & d0$grupo == g, ]; dd <- dd[order(dd$t), ]
  r <- ajusta(dd, y); r$categoria <- cat; r$grupo <- g; r$medida <- y
  out[[length(out) + 1]] <- r
}
# parcela nao protegida
np <- c("temporario", "intermediado", "autonomo_informal")
for (cat in c("todas", "enfermeiro", "tecnico_enfermagem", "auxiliar_enfermagem")) for (y in c("vinculos", "etc40")) {
  a <- d0[d0$categoria == cat, ]
  num <- aggregate(a[a$grupo %in% np, y], by = list(t = a$t[a$grupo %in% np]), sum)
  den <- a[a$grupo == "total", c("t", y, "fmes", "e", "te", "p", "tp")]
  dd <- merge(den, num, by = "t"); dd$parc <- 100 * dd$x / dd[[y]]
  r <- ajusta(dd, "parc"); r$categoria <- cat; r$grupo <- "parcela_nao_protegida"; r$medida <- ifelse(y == "vinculos", "pp_vinc", "pp_etc")
  out[[length(out) + 1]] <- r
}
res <- do.call(rbind, out)[, c("categoria", "grupo", "medida", "termo", "est", "ep", "li", "ls", "p")]
dir.create("saidas/its", showWarnings = FALSE)
write.csv(res, "saidas/its/its_vinculos.csv", row.names = FALSE)
op <- options(width = 220)
cat("== todas as categorias, milhares de vinculos ==\n")
print(format(res[res$categoria == "todas" & res$medida == "mil" & res$termo %in% c("incl_antes", "incl_emerg", "incl_depois", "degrau_depois", "excesso_mai22", "excesso_ago26"), ], digits = 3), row.names = FALSE)
cat("\n== parcela nao protegida (pontos percentuais) ==\n")
print(format(res[res$grupo == "parcela_nao_protegida" & res$termo %in% c("incl_antes", "incl_emerg", "incl_depois", "excesso_mai22", "excesso_ago26"), ], digits = 3), row.names = FALSE)

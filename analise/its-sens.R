# Sensibilidade da serie interrompida da parcela nao protegida.
# Definicoes (saidas/series/parcela_np_definicoes.csv): base; estrita (celetista intermediado 080400 contado como protegido).
# Inicio da emergencia em mar/2020 (principal) ou fev/2020; Newey-West lag 6 (principal) ou 12.
# Tambem: periodo antes so com 2019 (tendencia mais curta e mais recente).
.libPaths(c(Sys.getenv("R_LIBS_USER"), .libPaths()))
suppressMessages({ library(sandwich) })
# Run with the working directory set to analise/
d0 <- read.csv("saidas/series/parcela_np_definicoes.csv", colClasses = c(comp = "character"))
d0$ano <- as.integer(substr(d0$comp, 1, 4)); d0$mes <- as.integer(substr(d0$comp, 5, 6))
d0$t <- (d0$ano - 2018) * 12 + d0$mes; d0$fmes <- factor(d0$mes)
TP <- 54
ajusta <- function(dd, y, TE, lag) {
  dd$e <- as.integer(dd$t >= TE); dd$p <- as.integer(dd$t >= TP)
  dd$te <- pmax(0, dd$t - TE); dd$tp <- pmax(0, dd$t - TP)  # Xiao et al. 2021
  m <- lm(as.formula(paste(y, "~ t + e + te + p + tp + fmes")), data = dd)
  V <- NeweyWest(m, lag = lag, prewhite = FALSE)
  k <- c("t", "e", "te", "p", "tp"); b <- coef(m)[k]; Vk <- V[k, k]; gl <- df.residual(m); q <- qt(0.975, gl)
  L <- rbind(incl_antes = c(1, 0, 0, 0, 0), incl_emerg = c(1, 0, 1, 0, 0), incl_depois = c(1, 0, 1, 0, 1),
             degrau_emerg = c(0, 1, 0, 0, 0), degrau_depois = c(0, 0, 0, 1, 0),
             excesso_mai22 = c(0, 1, 53 - TE, 0, 0), excesso_ago26 = c(0, 1, 104 - TE, 1, 104 - TP))
  colnames(L) <- k; est <- as.vector(L %*% b); ep <- sqrt(diag(L %*% Vk %*% t(L)))
  data.frame(termo = rownames(L), est = est, li = est - q * ep, ls = est + q * ep, p = 2 * pt(-abs(est / ep), gl))
}
cen <- list(principal = list(TE = 27, lag = 6, ini = 1), inicio_fev20 = list(TE = 26, lag = 6, ini = 1),
            lag12 = list(TE = 27, lag = 12, ini = 1), antes_2019 = list(TE = 27, lag = 6, ini = 13))
out <- list()
for (def in c("terceirizado", "temp_aut", "base", "estrita")) for (cat in c("todas", "enfermeiro", "tecnico_enfermagem", "auxiliar_enfermagem")) for (nm in names(cen)) {
  s <- cen[[nm]]; dd <- d0[d0$definicao == def & d0$categoria == cat & d0$t >= s$ini, ]; dd <- dd[order(dd$t), ]
  r <- ajusta(dd, "pp_vinc", s$TE, s$lag); r$definicao <- def; r$categoria <- cat; r$cenario <- nm
  out[[length(out) + 1]] <- r
}
res <- do.call(rbind, out)[, c("definicao", "categoria", "cenario", "termo", "est", "li", "ls", "p")]
write.csv(res, "saidas/its/its_sensibilidade.csv", row.names = FALSE)
op <- options(width = 200)
print(format(res[res$categoria == "todas" & res$definicao %in% c("terceirizado", "temp_aut") & res$termo != "excesso_x", ], digits = 3), row.names = FALSE)
cat("\n")
print(format(res[res$categoria == "enfermeiro" & res$termo %in% c("excesso_mai22", "excesso_ago26"), ], digits = 3), row.names = FALSE)

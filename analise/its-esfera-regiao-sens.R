# Sensibilidade das series por esfera de governo e por regiao:
# natureza juridica fixada no primeiro mes do estabelecimento (saidas/series/esfera_fixa_grupo.csv), periodo antes so com 2019, degrau de recodificacao em jan/2019 e logito da parcela; distancias em dez/2022 e ago/2026.
# Saida: saidas/its/its_esfera_regiao_sens.csv (serie, desfecho, cenario, termo, est, li, ls).
.libPaths(c(Sys.getenv("R_LIBS_USER"), .libPaths()))
suppressMessages({ library(sandwich); library(MASS) })
# Run with the working directory set to analise/
TE <- 27; TP <- 54; MARCOS <- c(dez22 = 60, ago26 = 104)
cc <- c(comp = "character")
tempo <- function(d) { d$ano <- as.integer(substr(d$comp, 1, 4)); d$mes <- as.integer(substr(d$comp, 5, 6)); d$t <- (d$ano - 2018) * 12 + d$mes; d$fmes <- factor(d$mes); d[order(d$t), ] }
parcelas <- function(d) {
  w <- reshape(d[, c("comp", "grupo", "vinculos")], idvar = "comp", timevar = "grupo", direction = "wide"); w[is.na(w)] <- 0
  for (g in c("intermediado", "temporario", "autonomo_informal")) if (is.null(w[[paste0("vinculos.", g)]])) w[[paste0("vinculos.", g)]] <- 0
  data.frame(comp = w$comp, total = w$vinculos.total, terceirizado = 100 * w$vinculos.intermediado / w$vinculos.total,
             temp_aut = 100 * (w$vinculos.temporario + w$vinculos.autonomo_informal) / w$vinculos.total)
}
desenho <- function(d) { d$e <- as.integer(d$t >= TE); d$p <- as.integer(d$t >= TP); d$te <- pmax(0, d$t - TE); d$tp <- pmax(0, d$t - TP); d$s19 <- as.integer(d$t >= 13); d }
linha <- function(tt) c(0, 1, tt - TE, as.integer(tt >= TP), max(0, tt - TP))
linear <- function(d, y, extra = character(0), ini = 1) {
  d <- desenho(d[d$t >= ini, ]); k <- c("t", "e", "te", "p", "tp")
  m <- lm(as.formula(paste(y, "~", paste(c(k, extra, "fmes"), collapse = " + "))), data = d)
  V <- NeweyWest(m, lag = 6, prewhite = FALSE)[k, k]; b <- coef(m)[k]; q <- qt(0.975, df.residual(m))
  do.call(rbind, lapply(names(MARCOS), function(n) { L <- linha(MARCOS[[n]]); est <- sum(L * b); ep <- sqrt(drop(t(L) %*% V %*% L))
    data.frame(termo = paste0("excesso_", n), est = est, li = est - q * ep, ls = est + q * ep) }))
}
logito <- function(d, y) {
  d <- desenho(d); d$lg <- qlogis(d[[y]] / 100)
  m <- lm(lg ~ t + e + te + p + tp + fmes, data = d); V <- NeweyWest(m, lag = 6, prewhite = FALSE)
  B <- mvrnorm(5000, coef(m), V); X <- model.matrix(m); cf <- X; cf[, c("e", "te", "p", "tp")] <- 0
  do.call(rbind, lapply(names(MARCOS), function(n) { i <- which(d$t == MARCOS[[n]])
    dif <- 100 * (plogis(B %*% X[i, ]) - plogis(B %*% cf[i, ]))
    data.frame(termo = paste0("excesso_", n), est = 100 * (plogis(sum(coef(m) * X[i, ])) - plogis(sum(coef(m) * cf[i, ]))),
               li = quantile(dif, 0.025), ls = quantile(dif, 0.975)) }))
}
set.seed(2026)
S <- list()
es <- read.csv("saidas/series/esfera_grupo.csv", colClasses = cc)
for (k in c("federal", "estadual", "municipal")) S[[paste0("esfera_", k)]] <- parcelas(es[es$esfera == k, ])
rg <- read.csv("saidas/series/regiao_grupo.csv", colClasses = cc)
for (k in c("N", "NE", "SE", "S", "CO")) S[[paste0("regiao_", k)]] <- parcelas(rg[rg$regiao == k, ])
out <- list()
for (s in names(S)) { d <- tempo(S[[s]])
  for (y in c("terceirizado", "temp_aut")) {
    for (cen in list(list("principal", linear(d, y)), list("antes_2019", linear(d, y, ini = 13)),
                     list("degrau_jan2019", linear(d, y, extra = "s19")), list("logito", logito(d, y)))) {
      r <- cen[[2]]; r$cenario <- cen[[1]]; r$serie <- s; r$desfecho <- y; out[[length(out) + 1]] <- r }
  }
}
ef <- read.csv("saidas/series/esfera_fixa_grupo.csv", colClasses = cc)
for (k in c("federal", "estadual", "municipal")) { d <- tempo(parcelas(ef[ef$esfera == k, ]))
  for (y in c("terceirizado", "temp_aut")) { r <- linear(d, y); r$cenario <- "natureza_fixa"; r$serie <- paste0("esfera_", k); r$desfecho <- y; out[[length(out) + 1]] <- r } }
o <- do.call(rbind, out); rownames(o) <- NULL
write.csv(o[, c("serie", "desfecho", "cenario", "termo", "est", "li", "ls")], "saidas/its/its_esfera_regiao_sens.csv", row.names = FALSE)
x <- o[o$desfecho == "temp_aut", ]; x$v <- sprintf("%.1f (%.1f;%.1f)", x$est, x$li, x$ls)
print(reshape(x[, c("serie", "cenario", "termo", "v")], idvar = c("serie", "termo"), timevar = "cenario", direction = "wide"), row.names = FALSE)

# Serie interrompida das parcelas dos dois canais por esfera de governo (estabelecimentos publicos)
# e por regiao (todos os vinculos SUS). Mesmo modelo de its-robustez.R (OLS segmentado, dummies de mes,
# Newey-West lag 6, inclinacoes de Xiao et al. 2021).
# Saida: saidas/its/its_esfera_regiao.csv (serie, desfecho, termo, est, li, ls, parcelas nos marcos).
.libPaths(c(Sys.getenv("R_LIBS_USER"), .libPaths()))
suppressMessages(library(sandwich))
# Run with the working directory set to analise/
TE <- 27; TP <- 54
cc <- c(comp = "character")
tempo <- function(d) { d$ano <- as.integer(substr(d$comp, 1, 4)); d$mes <- as.integer(substr(d$comp, 5, 6)); d$t <- (d$ano - 2018) * 12 + d$mes; d$fmes <- factor(d$mes); d[order(d$t), ] }
parcelas <- function(d) {
  w <- reshape(d[, c("comp", "grupo", "vinculos")], idvar = "comp", timevar = "grupo", direction = "wide"); w[is.na(w)] <- 0
  for (g in c("intermediado", "temporario", "autonomo_informal")) if (is.null(w[[paste0("vinculos.", g)]])) w[[paste0("vinculos.", g)]] <- 0
  data.frame(comp = w$comp, total = w$vinculos.total, terceirizado = 100 * w$vinculos.intermediado / w$vinculos.total,
             temp_aut = 100 * (w$vinculos.temporario + w$vinculos.autonomo_informal) / w$vinculos.total)
}
ajusta <- function(d, y) {
  d$e <- as.integer(d$t >= TE); d$p <- as.integer(d$t >= TP); d$te <- pmax(0, d$t - TE); d$tp <- pmax(0, d$t - TP)
  k <- c("t", "e", "te", "p", "tp")
  m <- lm(as.formula(paste(y, "~ t + e + te + p + tp + fmes")), data = d)
  V <- NeweyWest(m, lag = 6, prewhite = FALSE)[k, k]; b <- coef(m)[k]; q <- qt(0.975, df.residual(m))
  L <- rbind(incl_antes = c(1, 0, 0, 0, 0), incl_emerg = c(1, 0, 1, 0, 0), incl_depois = c(1, 0, 1, 0, 1),
             excesso_mai22 = c(0, 1, 53 - TE, 0, 0), excesso_ago26 = c(0, 1, 104 - TE, 1, 104 - TP))
  est <- as.vector(L %*% b); ep <- sqrt(diag(L %*% V %*% t(L)))
  data.frame(termo = rownames(L), est = est, li = est - q * ep, ls = est + q * ep)
}
S <- list()
es <- read.csv("saidas/series/esfera_grupo.csv", colClasses = cc)
for (k in c("federal", "estadual", "municipal")) S[[paste0("esfera_", k)]] <- parcelas(es[es$esfera == k, ])
rg <- read.csv("saidas/series/regiao_grupo.csv", colClasses = cc)
for (k in c("N", "NE", "SE", "S", "CO")) S[[paste0("regiao_", k)]] <- parcelas(rg[rg$regiao == k, ])
out <- list()
for (s in names(S)) {
  d <- tempo(S[[s]])
  for (y in c("terceirizado", "temp_aut")) {
    r <- ajusta(d, y); r$serie <- s; r$desfecho <- y
    r$p_fev20 <- d[[y]][d$comp == "202002"]; r$p_mai22 <- d[[y]][d$comp == "202205"]; r$p_ago26 <- d[[y]][d$comp == "202608"]
    r$n_ago26 <- d$total[d$comp == "202608"]; out[[length(out) + 1]] <- r
  }
}
o <- do.call(rbind, out)
write.csv(o[, c("serie", "desfecho", "termo", "est", "li", "ls", "p_fev20", "p_mai22", "p_ago26", "n_ago26")], "saidas/its/its_esfera_regiao.csv", row.names = FALSE)
print(o[o$termo %in% c("excesso_mai22", "excesso_ago26"), c("serie", "desfecho", "termo", "est", "li", "ls", "p_fev20", "p_ago26")], digits = 3)

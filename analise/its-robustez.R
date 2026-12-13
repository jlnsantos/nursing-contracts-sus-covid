# Analises de robustez.
# gls_ar1 usa AR(1) com rho fixado na autocorrelacao de ordem 1 dos residuos do OLS (Prais-Winsten), porque o rho livre vai a 1.
# Mesmo modelo de its-vinculos.R (OLS segmentado, dummies de mes, Newey-West lag 6, inclinacoes de Xiao et al. 2021).
# Saida: saidas/its/its_robustez.csv e saidas/its/diagnosticos.txt
.libPaths(c(Sys.getenv("R_LIBS_USER"), .libPaths()))
suppressMessages({ library(sandwich); library(nlme) })
# Run with the working directory set to analise/
TE <- 27; TP <- 54
tempo <- function(d) { d$ano <- as.integer(substr(d$comp, 1, 4)); d$mes <- as.integer(substr(d$comp, 5, 6)); d$t <- (d$ano - 2018) * 12 + d$mes; d$fmes <- factor(d$mes); d[order(d$t), ] }
cc <- c(comp = "character")
pn <- read.csv("saidas/series/parcela_np_definicoes.csv", colClasses = cc)
pn <- pn[pn$categoria == "todas", ]
ng <- read.csv("saidas/series/nacional_grupo_categoria.csv", colClasses = cc); ng <- ng[ng$categoria == "todas", ]
nt <- read.csv("saidas/series/natureza_grupo.csv", colClasses = cc)
ns <- read.csv("saidas/series/nao_sus_grupo.csv", colClasses = cc)
parcelas <- function(d, chave) {  # d com colunas comp, grupo, vinculos, (chave)
  w <- reshape(d[, c("comp", "grupo", "vinculos")], idvar = "comp", timevar = "grupo", direction = "wide")
  w[is.na(w)] <- 0
  data.frame(comp = w$comp, terceirizado = 100 * w$vinculos.intermediado / w$vinculos.total,
             temp_aut = 100 * (w$vinculos.temporario + w$vinculos.autonomo_informal) / w$vinculos.total)
}
S <- list()
S$sus <- merge(pn[pn$definicao == "terceirizado", c("comp", "pp_vinc")], pn[pn$definicao == "temp_aut", c("comp", "pp_vinc")], by = "comp")
names(S$sus) <- c("comp", "terceirizado", "temp_aut")
S$nao_sus <- parcelas(ns)
for (k in c("publica", "empresarial", "sem_fins")) S[[k]] <- parcelas(nt[nt$natureza == k, ])
S$sus_menos_nao_sus <- data.frame(comp = S$sus$comp, terceirizado = S$sus$terceirizado - S$nao_sus$terceirizado[match(S$sus$comp, S$nao_sus$comp)],
                                  temp_aut = S$sus$temp_aut - S$nao_sus$temp_aut[match(S$sus$comp, S$nao_sus$comp)])

desenho <- function(d, TE, TP) {
  d$e <- as.integer(d$t >= TE); d$p <- as.integer(d$t >= TP); d$te <- pmax(0, d$t - TE); d$tp <- pmax(0, d$t - TP)
  d$s19 <- as.integer(d$t >= 13); d$r23 <- pmin(pmax(d$t - 65, 0), 5) / 5; d
}
ajusta <- function(d, y, TE = 27, TP = 54, lag = 6, extra = character(0), sem_p = FALSE, fim = 104, gls_ar1 = FALSE) {
  d <- desenho(d[d$t <= fim, ], TE, TP)
  k <- c("t", "e", "te", if (fim >= TP) c(if (!sem_p) "p", "tp"))
  f <- as.formula(paste(y, "~", paste(c(k, extra, "fmes"), collapse = " + ")))
  if (gls_ar1) { m0 <- lm(f, data = d); rho <- acf(resid(m0), lag.max = 1, plot = FALSE)$acf[2]; m <- gls(f, data = d, correlation = corAR1(rho, form = ~ t, fixed = TRUE)); b <- coef(m)[k]; V <- vcov(m)[k, k]; gl <- nrow(d) - length(coef(m)) }
  else { m <- lm(f, data = d); V <- NeweyWest(m, lag = lag, prewhite = FALSE)[k, k]; b <- coef(m)[k]; gl <- df.residual(m) }
  q <- qt(0.975, gl)
  pontos <- c(mai22 = 53, ago26 = 104, dez22 = 60); pontos <- pontos[pontos <= fim]
  L <- rbind(incl_antes = setNames(as.numeric(k == "t"), k))
  for (nm in names(pontos)) { tt <- pontos[nm]
    v <- setNames(rep(0, length(k)), k); v["e"] <- 1; v["te"] <- tt - TE
    if ("tp" %in% k && tt >= TP) { v["tp"] <- tt - TP; if ("p" %in% k) v["p"] <- 1 }
    L <- rbind(L, v); rownames(L)[nrow(L)] <- paste0("excesso_", nm) }
  est <- as.vector(L %*% b); ep <- sqrt(diag(L %*% V %*% t(L)))
  data.frame(termo = rownames(L), est = est, li = est - q * ep, ls = est + q * ep)
}
out <- list(); add <- function(r, serie, desf, cen) { r$serie <- serie; r$desfecho <- desf; r$cenario <- cen; out[[length(out) + 1]] <<- r }
for (s in names(S)) for (y in c("terceirizado", "temp_aut")) {
  d <- tempo(S[[s]])
  add(ajusta(d, y), s, y, "principal")
  if (s == "sus") {
    add(ajusta(d, y, extra = "s19"), s, y, "degrau_jan2019")
    add(ajusta(d, y, extra = "r23"), s, y, "rampa_2023")
    add(ajusta(d, y, extra = c("s19", "r23")), s, y, "degrau_jan2019_e_rampa_2023")
    add(ajusta(d, y, sem_p = TRUE), s, y, "sem_degrau_jun2022")
    add(ajusta(d, y, TP = 48), s, y, "segundo_corte_dez2021")
    add(ajusta(d, y, TP = 60), s, y, "segundo_corte_dez2022")
    add(ajusta(d, y, lag = 4), s, y, "lag4_regra_automatica")
    add(ajusta(d, y, fim = 60), s, y, "serie_ate_dez2022")
    add(ajusta(d, y, gls_ar1 = TRUE), s, y, "prais_winsten_rho_fixo")
  }
}
# contagens, com e sem a rampa de 2023
d <- tempo(ng); d$mil <- d$vinculos / 1000
for (g in c("total", "publico", "celetista", "temporario", "intermediado", "autonomo_informal")) {
  dd <- d[d$grupo == g, ]
  add(ajusta(dd, "mil"), "sus", paste0("mil_", g), "principal")
  r <- ajusta(dd, "mil", extra = "r23"); add(r, "sus", paste0("mil_", g), "rampa_2023")
}
# inclinacao depois para servidores, com e sem rampa
inc <- function(dd, extra) { dd <- desenho(dd, TE, TP); m <- lm(as.formula(paste("mil ~ t + e + te + p + tp +", paste(c(extra, "fmes"), collapse = "+"))), data = dd)
  V <- NeweyWest(m, lag = 6, prewhite = FALSE); l <- setNames(rep(0, length(coef(m))), names(coef(m))); l[c("t", "te", "tp")] <- 1
  est <- sum(l * coef(m)); ep <- sqrt(as.numeric(t(l) %*% V %*% l)); q <- qt(0.975, df.residual(m)); data.frame(termo = "incl_depois", est = est, li = est - q * ep, ls = est + q * ep) }
add(inc(d[d$grupo == "publico", ], character(0)), "sus", "mil_publico", "principal")
add(inc(d[d$grupo == "publico", ], "r23"), "sus", "mil_publico", "rampa_2023")
# logito da parcela, contrafactual por simulacao dos coeficientes (5000 sorteios)
set.seed(2026)
d <- tempo(S$sus)
for (y in c("terceirizado", "temp_aut")) {
  dd <- desenho(d, TE, TP); dd$lg <- qlogis(dd[[y]] / 100)
  m <- lm(lg ~ t + e + te + p + tp + fmes, data = dd); V <- NeweyWest(m, lag = 6, prewhite = FALSE)
  B <- MASS::mvrnorm(5000, coef(m), V)
  X <- model.matrix(m); cf <- X; cf[, c("e", "te", "p", "tp")] <- 0
  for (tt in c(53, 104)) { i <- which(dd$t == tt)
    dif <- 100 * (plogis(B %*% X[i, ]) - plogis(B %*% cf[i, ]))
    add(data.frame(termo = paste0("excesso_", ifelse(tt == 53, "mai22", "ago26")), est = 100 * (plogis(sum(coef(m) * X[i, ])) - plogis(sum(coef(m) * cf[i, ]))),
                   li = quantile(dif, 0.025), ls = quantile(dif, 0.975)), "sus", y, "logito") }
}
# ARIMA ajustado so ao periodo pre, AR(1) com tendencia linear, previsao com intervalo de predicao
for (y in c("terceirizado", "temp_aut")) {
  pre <- d[d$t <= 26, ]; m <- arima(pre[[y]], order = c(1, 0, 0), xreg = pre$t)
  pr <- predict(m, n.ahead = 78, newxreg = 27:104)
  for (tt in c(53, 104)) { j <- tt - 26; obs <- d[[y]][d$t == tt]
    add(data.frame(termo = paste0("excesso_", ifelse(tt == 53, "mai22", "ago26")), est = obs - pr$pred[j], li = obs - pr$pred[j] - 1.96 * pr$se[j], ls = obs - pr$pred[j] + 1.96 * pr$se[j]), "sus", y, "arima_pre_ar1_intervalo_predicao") }
}
# intervalo de predicao do modelo principal (mes isolado)
for (y in c("terceirizado", "temp_aut")) {
  dd <- desenho(d, TE, TP); m <- lm(as.formula(paste(y, "~ t + e + te + p + tp + fmes")), data = dd)
  V <- NeweyWest(m, lag = 6, prewhite = FALSE); X <- model.matrix(m); cf <- X; cf[, c("e", "te", "p", "tp")] <- 0
  for (tt in c(53, 104)) { i <- which(dd$t == tt); est <- dd[[y]][i] - sum(coef(m) * cf[i, ])
    se <- sqrt(as.numeric(t(cf[i, ]) %*% V %*% cf[i, ]) + summary(m)$sigma^2)
    add(data.frame(termo = paste0("excesso_", ifelse(tt == 53, "mai22", "ago26")), est = est, li = est - 1.96 * se, ls = est + 1.96 * se), "sus", y, "observado_menos_previsto_intervalo_predicao") }
}
# placebo no periodo pre (so jan/2018 a fev/2020): interrupcao falsa em fev/2019 e em ago/2019, esta com controle do degrau de jan/2019
for (y in c("terceirizado", "temp_aut")) for (pc in list(list(T0 = 14, s19 = FALSE, nm = "placebo_fev2019"), list(T0 = 20, s19 = TRUE, nm = "placebo_ago2019_com_degrau_jan2019"))) {
  pre <- desenho(d[d$t <= 26, ], 999, 999); pre$e <- as.integer(pre$t >= pc$T0); pre$te <- pmax(0, pre$t - pc$T0)
  m <- lm(as.formula(paste(y, "~", paste(c("t", "e", "te", if (pc$s19) "s19", "fmes"), collapse = "+"))), data = pre)
  V <- NeweyWest(m, lag = 6, prewhite = FALSE); q <- qt(0.975, df.residual(m))
  for (k in c("e", "te")) add(data.frame(termo = paste0("placebo_", k), est = coef(m)[k], li = coef(m)[k] - q * sqrt(V[k, k]), ls = coef(m)[k] + q * sqrt(V[k, k])), "sus", y, pc$nm)
}
res <- do.call(rbind, out); rownames(res) <- NULL
res <- res[, c("serie", "desfecho", "cenario", "termo", "est", "li", "ls")]
write.csv(res, "saidas/its/its_robustez.csv", row.names = FALSE)
# diagnosticos dos residuos do modelo principal
sink("saidas/its/diagnosticos.txt")
for (y in c("terceirizado", "temp_aut")) {
  dd <- desenho(d, TE, TP); m <- lm(as.formula(paste(y, "~ t + e + te + p + tp + fmes")), data = dd)
  cat("==", y, "==\n"); print(Box.test(resid(m), lag = 12, type = "Ljung-Box"))
  a <- acf(resid(m), lag.max = 12, plot = FALSE); p <- pacf(resid(m), lag.max = 12, plot = FALSE)
  cat("ACF 1-12:", round(a$acf[2:13], 2), "\nPACF 1-12:", round(p$acf[1:12], 2), "\n")
  g <- gls(as.formula(paste(y, "~ t + e + te + p + tp + fmes")), data = dd, correlation = corAR1(form = ~ t))
  cat("rho AR(1) GLS livre:", round(coef(g$modelStruct$corStruct, unconstrained = FALSE), 3), " (vai a fronteira; usado rho fixo = ACF 1)\n")
  cat("lag automatico floor(4*(n/100)^(2/9)):", floor(4 * (nrow(dd) / 100)^(2 / 9)), "\n\n")
}
sink()
op <- options(width = 200)
print(format(res, digits = 3), row.names = FALSE)

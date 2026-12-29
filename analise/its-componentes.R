# Tabela S8, componentes do canal de prazo determinado e autônomos e diferenças mensais entre tipos de estabelecimento.
# Mesmo modelo de its-vinculos.R, com e sem degrau em jan/2019 e rampa de jun a out/2023.
# Saida: saidas/its/its_componentes.csv
.libPaths(c(Sys.getenv("R_LIBS_USER"), .libPaths()))
suppressMessages(library(sandwich))
# Run with the working directory set to analise/
le <- function(d) { w <- reshape(d[, c("comp", "grupo", "vinculos")], idvar = "comp", timevar = "grupo", direction = "wide"); names(w) <- sub("vinculos.", "", names(w), fixed = TRUE); w[order(w$comp), ] }
n <- read.csv("saidas/series/nacional_grupo_categoria.csv"); s <- read.csv("saidas/series/natureza_grupo.csv")
N <- le(n[n$categoria == "todas", ]); P <- le(s[s$natureza == "publica", ]); B <- le(s[s$natureza == "empresarial", ]); F <- le(s[s$natureza == "sem_fins", ])
stopifnot(nrow(N) == 104, nrow(P) == 104, all(N$comp == P$comp), all(N$comp == B$comp), all(N$comp == F$comp))
canal <- function(m) 100 * (m$temporario + m$autonomo_informal) / m$total
fixo <- function(m) 100 * m$temporario / m$total
aut <- function(m) 100 * m$autonomo_informal / m$total
t <- 1:104; e <- +(t >= 27); te <- pmax(t - 27, 0); p <- +(t >= 54); tp <- pmax(t - 54, 0); mes <- factor((t - 1) %% 12)
degrau <- +(t >= 13); rampa <- pmin(pmax(t - 65, 0), 5) / 5
contr <- function(m, L) { V <- NeweyWest(m, lag = 6, prewhite = FALSE); b <- coef(m); v <- setNames(numeric(length(b)), names(b)); v[names(L)] <- L; est <- sum(v * b); h <- qt(.975, m$df.residual) * sqrt(drop(t(v) %*% V %*% v)); c(est, est - h, est + h) }
Y <- list(canal_sus = canal(N), fixo_sus = fixo(N), autonomo_sus = aut(N), canal_publico = canal(P), fixo_publico = fixo(P), publico_menos_empresarial = canal(P) - canal(B), publico_menos_sem_fins = canal(P) - canal(F))
out <- do.call(rbind, lapply(names(Y), function(k) { y <- Y[[k]]
  a <- lm(y ~ t + e + te + p + tp + mes); b <- lm(y ~ t + e + te + p + tp + mes + degrau + rampa)
  M <- c(e = 1, te = 26); A <- c(e = 1, te = 77, p = 1, tp = 50)
  r <- rbind(contr(a, c(t = 1)), contr(a, M), contr(a, A), contr(b, M), contr(b, A))
  data.frame(serie = k, modelo = c("principal", "principal", "principal", "degrau_rampa", "degrau_rampa"), termo = c("incl_antes", "excesso_mai22", "excesso_ago26", "excesso_mai22", "excesso_ago26"), est = r[, 1], li = r[, 2], ls = r[, 3], fev20 = y[26], mai22 = y[53], ago26 = y[104]) }))
write.csv(out, "saidas/its/its_componentes.csv", row.names = FALSE)
cr <- function(m) c(m$temporario[c(26, 53)], m$autonomo_informal[c(26, 53)], m$total[c(26, 53)])
g <- rbind(sus = cr(N), publico = cr(P)); colnames(g) <- c("fixo_fev20", "fixo_mai22", "aut_fev20", "aut_mai22", "total_fev20", "total_mai22")
write.csv(data.frame(serie = rownames(g), g), "saidas/its/crescimento_emergencia.csv", row.names = FALSE)
print(out, digits = 3); print(g)

# Contrafactual da figura: modelo segmentado completo, previsto com os termos de emergencia e depois zerados
# (a mesma tendencia anterior usada nos excessos de its-vinculos.R e its-sens.R).
.libPaths(c(Sys.getenv("R_LIBS_USER"), .libPaths()))
# Run with the working directory set to analise/
d0 <- read.csv("saidas/series/parcela_np_definicoes.csv", colClasses = c(comp = "character"))
d0$ano <- as.integer(substr(d0$comp, 1, 4)); d0$mes <- as.integer(substr(d0$comp, 5, 6))
d0$t <- (d0$ano - 2018) * 12 + d0$mes; d0$fmes <- factor(d0$mes)
TE <- 27; TP <- 54
out <- list()
for (def in c("terceirizado", "temp_aut", "base", "estrita")) {
  dd <- d0[d0$definicao == def & d0$categoria == "todas", ]; dd <- dd[order(dd$t), ]
  dd$e <- as.integer(dd$t >= TE); dd$p <- as.integer(dd$t >= TP); dd$te <- pmax(0, dd$t - TE); dd$tp <- pmax(0, dd$t - TP)  # Xiao et al. 2021
  m <- lm(pp_vinc ~ t + e + te + p + tp + fmes, data = dd)
  cf <- dd; cf$e <- 0; cf$p <- 0; cf$te <- 0; cf$tp <- 0
  out[[def]] <- data.frame(comp = dd$comp, definicao = def, observado = dd$pp_vinc, ajustado = fitted(m), contrafactual = predict(m, cf))
}
write.csv(do.call(rbind, out), "saidas/its/contrafactual_parcela.csv", row.names = FALSE)
cat("ok\n")

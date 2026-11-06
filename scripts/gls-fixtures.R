# Reference fits for trend.test.js: nlme::gls(y ~ year, correlation = corCAR1(form = ~ year), method = "REML")
# Usage: Rscript scripts/gls-fixtures.R   (needs nlme, jsonlite)
library(nlme)
library(jsonlite)

yrs <- 1985:2024
set.seed(182)
ar1 <- function(n, phi, sd = 1) as.numeric(arima.sim(list(ar = phi), n = n, sd = sd))

cases <- list(
  # Landsat hexagons (m2): zeros and unsurveyed years
  real_zeros_gaps = list(
    year = yrs,
    value = list(56250,74691,NULL,0,25200,3771,2376,17055,NULL,900,40437,14382,6939,297,25560,71244,38502,6750,23391,1935,0,14976,15597,2520,57717,3420,29691,40293,7893,13095,2403,0,2988,11052,3861,297,21906,1368,9891,7596)),
  real_decline_gaps = list(
    year = yrs,
    value = list(73557,60750,48384,70569,93312,67248,74970,51093,46188,NULL,NULL,36522,35316,29304,45792,24867,39906,52245,28170,36819,35325,28404,34164,34731,50283,25335,24768,67203,26226,35919,28656,27027,43236,43623,31014,33111,46314,32328,35730,17091)),
  # Planet hexagon from issue #123: five points, one zero
  short_five_zero = list(year = 2021:2025, value = list(900, 0, 1179, 3285, 5976)),
  short_five_noisy = list(year = 2021:2025, value = list(120, 340, 210, 480, 390)),
  strong_ar1 = list(year = yrs, value = as.list(round(5000 + 40 * (yrs - 1985) + ar1(40, 0.85, 800)))),
  strong_ar1_decline = list(year = yrs, value = as.list(round(20000 - 150 * (yrs - 1985) + ar1(40, 0.7, 1500)))),
  near_zero_trend = list(year = yrs, value = as.list(round(10000 + ar1(40, 0.3, 1200)))),
  white_noise_trend = list(year = yrs, value = as.list(round(8000 + 90 * (yrs - 1985) + rnorm(40, 0, 1500)))),
  sparse_gaps = list(year = c(1985, 1986, 1990, 1991, 1992, 1999, 2000, 2008, 2015, 2016, 2017, 2024),
                     value = list(100, 140, 90, 200, 260, 310, 280, 500, 640, 600, 720, 900)),
  recent_window = list(year = 2010:2024, value = as.list(round(3000 + 200 * (2010:2024 - 2010) + ar1(15, 0.5, 600))))
)

out <- list()
for (name in names(cases)) {
  d <- data.frame(year = cases[[name]]$year,
                  value = sapply(cases[[name]]$value, function(v) if (is.null(v)) NA else v))
  d <- d[!is.na(d$value), ]
  fit <- tryCatch(
    gls(value ~ year, data = d, correlation = corCAR1(form = ~ year), method = "REML"),
    error = function(e) { message("DROPPED ", name, ": ", conditionMessage(e)); NULL })
  if (is.null(fit)) next
  phi <- as.numeric(coef(fit$modelStruct$corStruct, unconstrained = FALSE))
  # nlme lets phi run to ~1; the app caps it at 0.99, so the reference is the fit with phi fixed there
  capped <- phi > 0.99
  if (capped) {
    fit <- gls(value ~ year, data = d, correlation = corCAR1(value = 0.99, form = ~ year, fixed = TRUE), method = "REML")
    phi <- 0.99
  }
  tab <- summary(fit)$tTable
  message(sprintf("%-20s n=%2d phi=%.5f slope=%.6g p=%.5g", name, nrow(d), phi, tab["year", 1], tab["year", 4]))
  out[[name]] <- list(
    year = cases[[name]]$year,
    value = lapply(cases[[name]]$value, function(v) if (is.null(v)) NULL else v),
    n = nrow(d), phi = phi, capped = capped,
    slope = tab["year", 1], intercept = tab["(Intercept)", 1],
    se = tab["year", 2], p = tab["year", 4])
}
write_json(out, "src/utils/fixtures/gls-fixtures.json", auto_unbox = TRUE, digits = NA, null = "null", pretty = TRUE)

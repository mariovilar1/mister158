# Registro de cambios

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/). Versionado semántico.

## [Sin publicar]

### Añadido
- Fase 0: estructura del repositorio, documentación base (`README`, `AGENTS`, `CLAUDE`, `docs/`) y CI en GitHub Actions
  (sintaxis + pruebas unitarias con cobertura) para cada pull request y cada push a `main`.
- Fase 1: motor de reglas en `app/js/dominio/`:
  - Dinero en céntimos enteros, conversión y formato es-ES.
  - Penalizaciones por jornada (5/4/3/2 €) con reparto de empates y redondeo hacia abajo a múltiplos de 0,05 € (D1).
  - Importación de jornadas históricas sin puntos; las penalizaciones históricas no se recalculan (D3).
  - Publicación y edición de jornadas con instantánea de penalizaciones.
  - Clasificación por jornada y general (diferencia con el líder, cambio de posición, empates, datos pendientes).
  - Cierre de temporada: bloqueo con jornadas pendientes, sin puntos o empate en cabeza (D2 pendiente).
  - Economía: penalizado, exento (campeón), exigible, pagado, pendiente, exceso y presupuesto de la cena.
  - Previsión del bote descontando al líder (D5).
- Fixture del histórico J1–J15 verificado: 12 acumulados y 209,95 €.

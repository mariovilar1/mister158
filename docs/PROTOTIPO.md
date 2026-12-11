# Prototipo visual de la web pública (fase 4)

Estado: **pendiente de aprobación por Mario**. El prototipo es el propio código de `app/` (sin copias aparte): al
aprobarse, la implementación definitiva sustituye la fuente de datos local por la lectura de Supabase y añade las
pruebas Playwright en la CI.

## Cómo verlo
- En local: `python3 -m http.server 8158` en la raíz del repositorio y abrir `http://127.0.0.1:8158/app/`.
- Datos: `tests/fixtures/historico-2026-27.json` (penalizaciones reales J1–J15, idénticas a las cargadas en Supabase
  en la fase 3). Sin puntuaciones: no se inventan.

## Identidad visual
- Idea: el videomarcador del estadio. Panel negro, cifras condensadas, luz lima.
- Imagen principal: la tira de 38 casillas (una por jornada) que se enciende al publicar cada jornada.
- Colores: negro carbón y verde lima; coral solo para la penalización máxima (5 €) y los avisos.
- Tipografía: Barlow Condensed (titulares y cifras) y Barlow (texto), alojadas en `app/fuentes/` (OFL).
- Iconos: Lucide 1.76.0 (ISC), sprite en `app/iconos/iconos.svg` generado por `scripts/generar-iconos.js`.
- Modo oscuro por defecto y modo claro seleccionable (la preferencia se guarda en `localStorage`; solo el tema).
- Navegación (D9): Inicio, Clasificación, Jornadas y Estadísticas; barra inferior en móvil y lateral en escritorio (≥ 960 px).
- Sin textos explicativos del funcionamiento interno; avisos solo ante situaciones reales.
- Acceso discreto a la administración en el pie (`#admin`), sin formulario ni credenciales.

## Las 33 funcionalidades aprobadas

Estado en el prototipo: **Real** = funciona con los datos reales; **Vacío** = estado vacío diseñado hasta que haya
puntos; **Fase 5/6** = panel de administración o cierre de temporada.

| # | Funcionalidad | Dónde | Estado |
|---|---|---|---|
| 1 | Clasificación general por puntos | Inicio, Clasificación › Puntos | Vacío |
| 2 | Clasificación económica | Inicio (resumen), Clasificación › Penalizaciones | Real |
| 3 | Bote acumulado y previsión final | Inicio | Real (la previsión para la cena aparece cuando haya líder único) |
| 4 | Diferencia de puntos con el líder | Clasificación › Puntos | Vacío |
| 5 | Resumen de la última jornada | Inicio | Real (penalizaciones; puntos vacío) |
| 6 | Cambios de posición respecto a la jornada anterior | Clasificación › Puntos | Vacío |
| 7 | Histórico de las 38 jornadas | Jornadas | Real (15 publicadas, 23 pendientes) |
| 8 | Puntuaciones individuales | Jornada › Puntuaciones | Vacío |
| 9 | Cálculo automático de penalizaciones | Motor y BD (probados); se usa al publicar | Fase 5 (introducción de puntos) |
| 10 | Gestión automática de empates | Motor y BD (probados) | Fase 5 |
| 11 | Evolución de puntos y posiciones | Ficha | Vacío |
| 12 | Evolución de penalizaciones | Ficha (gráfico por jornada y detalle) | Real |
| 13 | Media de puntos por jornada | Ficha | Vacío |
| 14 | Mejor y peor jornada | Ficha | Vacío |
| 15 | Jornadas ganadas | Ficha | Vacío |
| 16 | Rachas sin penalizaciones | Ficha, Estadísticas | Real |
| 17 | Récord de puntos en una jornada | Estadísticas (tarjeta «Récords de puntos») | Vacío |
| 18 | Jugador más penalizado | Estadísticas | Real |
| 19 | Jugador menos penalizado | Estadísticas | Real |
| 20 | Mayor número de victorias | Estadísticas | Vacío |
| 21 | Mayor número de últimas posiciones | Estadísticas | Vacío (no se deducen de los importes) |
| 22 | Comparador entre dos participantes | Estadísticas | Real en lo económico; puntos vacío |
| 23 | Penalizaciones acumuladas | Inicio, Clasificación › Penalizaciones, ficha | Real |
| 24 | Previsión del bote descontando al líder | Inicio | Oculta hasta que haya líder único (D5) |
| 25 | Registro de pagos al finalizar | Clasificación › Penalizaciones (tabla de pagos al cierre) | Fase 6 |
| 26 | Exención automática del campeón | Tabla de pagos al cierre | Al cierre (motor y BD ya lo hacen) |
| 27 | Acceso protegido para administradores | Administración | Fase 5 |
| 28 | Introducción de puntos por jornada | Administración | Fase 5 |
| 29 | Edición de jornadas anteriores | Administración | Fase 5 |
| 30 | Gestión de participantes | Administración | Fase 5 |
| 31 | Gestión de nuevas temporadas | Administración | Fase 6 |
| 32 | Exportación de datos | Administración | Fase 6 |
| 33 | Reglamento consultable | `docs/REGLAMENTO.md` (sin pantalla pública, D9) | Documentación interna |

D2 y D8 siguen pendientes; la web solo avisa si se da la situación real (empate en cabeza al cierre o participante desactivado).

## Comprobado
- Sin errores ni avisos de consola en móvil (iPhone 13) y escritorio (1366 px), con la CSP estricta activa.
- Sin desbordamiento horizontal a 360 px en modo claro y oscuro.
- Cifras revisadas contra la base de datos real: 209,95 €, 531,95 €, 12 acumulados, J12 = 13,95 €.

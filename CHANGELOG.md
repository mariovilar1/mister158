# Registro de cambios

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/). Versionado semántico.

## [Sin publicar]

### Datos
- J16 (15/12/2026) y J17 (22/12/2026) publicadas en `mister158` con el procedimiento semanal; bote 237,95 €.

### Cambiado (ficha de participante)
- Tarjeta «Puntos»: puntuación máxima (con todas las jornadas en que se logró) y media, solo de jornadas finalizadas
  (D13: las parciales no cuentan). Motor: `resumenPuntos`.
- Gráfico «Jornada a jornada»: al seleccionar una jornada sin jugar ya no aparece «Jxx: pendiente.».

### Corregido (despliegue, A21)
- `pages.yml`: empaquetado y despliegue en trabajos separados para evitar la carrera «No artifacts named
  github-pages» al desplegar tras la CI de `main`.

### Añadido (jornadas parciales, D13)
- Migración `jornadas_parciales`: estado `parcial`, RPC `guardar_jornada_parcial` y disparador de coherencia; pgTAP 07.
- Motor: `guardarJornadaParcial`, `tienePuntosParciales`, `ESTADO`; la general suma parciales y lo indica; el cierre
  se bloquea con parciales. Pruebas unitarias con varias parciales a la vez.
- Web: etiqueta «Parcial» en Jornadas e Inicio, detalle provisional sin penalizaciones y aviso «Incluye Jxx
  provisional» en la general. Panel: guardar, actualizar y finalizar parciales. `operar-jornadas.js --parcial`.
- Pruebas Playwright (web y panel) e integración del procedimiento con parciales simultáneas.

### Añadido (procedimiento semanal, A20)
- `docs/PROCEDIMIENTO-SEMANAL.md`: equivalencias Mister → MISTER 158, extracción desde capturas, saldo negativo,
  jornadas pendientes, vista previa, aprobación, publicación, seguridad y errores.
- `scripts/operar-jornadas.js`: simulación (siempre revertida) y aplicación por las RPC del panel, con comprobaciones
  previas y posteriores y marca de auditoría `operacion / claude-mcp`.
- Puntos J1–J15 (`tests/fixtures/puntos-2026-27-j1-j15.tsv`) y pruebas `tests/unit/operar-jornadas.test.js`:
  180 puntuaciones, 0 discrepancias con las 61 penalizaciones históricas.

### Añadido (saldo negativo, D11)
- Motor: `saldoNegativo` por puntuación; quien no puntúa por saldo negativo queda último y, si son varios, empatan en
  la cola (`gruposDePosicion`, `posicionesDeJornada`, `calcularPenalizaciones`, `clasificacionJornada`).
- Migración `20261211185453_saldo_negativo` (columna `puntuaciones.saldo_negativo`) y prueba pgTAP 06.
- Panel: casilla «SN» en el editor; importación con `-4 SN`; exportación CSV con la misma marca.
- Web pública: etiqueta «SN» en la clasificación de la jornada.
- Pruebas unitarias (`tests/unit/saldo-negativo.test.js`) y de interfaz del editor y la importación.
- D11, D12 (sin sincronización automática con Mister) y A19 en `docs/DECISIONES.md`; regla en `docs/REGLAMENTO.md`.

### Añadido (fase 5)
- Panel de administración en `#admin`: acceso con contraseña y TOTP (alta con QR, verificación, segundo dispositivo),
  cierre y caducidad de sesión; editor de jornadas con vista previa y confirmación al editar; importación masiva
  desde Excel/CSV con discrepancias del histórico; participantes, desactivación (D8), cierre (D2), nueva temporada,
  pagos, exportación JSON/CSV y auditoría.
- Migración `20261211144737_panel_administracion` y prueba pgTAP 05.
- Pruebas: unitarias de importación y Auth, Playwright del panel con Supabase simulado y prueba de integración real
  contra Supabase local en la CI (`scripts/prueba-integracion-admin.js`).
- `docs/ADMINISTRACION.md`: configuración del TOTP, carga de puntos y recuperación del acceso.

### Añadido (fase 4, versión definitiva)
- Lectura de Supabase por REST con la clave publicable (`app/js/datos/fuente-supabase.js`) y su host en la CSP.
- Pruebas Playwright (`tests/e2e/`) en la CI y comprobación de lectura real de Supabase (`scripts/comprobar-supabase.js`).
- Despliegue en GitHub Pages (`.github/workflows/pages.yml`) y servidor estático de pruebas.
- Clasificación por puntos, puntos por jornada y ganador de cada jornada, listos para cuando haya puntos.

### Cambiado (fase 4, D10)
- Bote dentro del marcador de Inicio; sin bote máximo, previsiones, «Sin cobrar» ni gráfico de evolución del bote.
- Estados vacíos compactos sin esqueletos; casillas de jornada sin importes; penalizaciones en coral con leyenda.

### Añadido (fase 4, prototipo)
- Web pública en `app/`: Inicio, Clasificación, Jornadas, Estadísticas, fichas de participante y acceso discreto a la
  administración. Modo oscuro por defecto y claro; móvil primero; CSP estricta.
- `app/js/dominio/estadisticas.js`: evolución de penalizaciones y del bote, rachas, extremos y posiciones económicas.
- Fuentes Barlow (OFL) e iconos Lucide (ISC) alojados en el repositorio; `scripts/generar-iconos.js`.
- `docs/PROTOTIPO.md` con la cobertura de las 33 funcionalidades.
- D9: navegación Inicio, Clasificación, Jornadas y Estadísticas; sin apartados Economía ni Reglamento; textos internos eliminados.

### Añadido (fase 3)
- Migración de datos `20261211131144_datos_temporada_2026_27`: temporada 2026/27 (38 jornadas), 12 participantes,
  tramos 5/4/3/2 € y penalizaciones históricas J1–J15 (209,95 €), sin puntuaciones ni pagos.
- `scripts/generar-carga-temporada.js`: genera la migración y la prueba pgTAP `04_datos_reales` desde el fixture.
- CI: comprobación de que la migración de datos y la prueba 04 están al día con el fixture.

### Operación (fase 3, 11/12/2026)
- Migración de datos aplicada en `mister158` y verificada; archivo renombrado a la versión remota `20261211131144`.

### Cambiado (fase 3)
- Las pruebas pgTAP 01–03 vacían los datos reales dentro de su transacción para seguir partiendo de un esquema vacío.

### Operación (11/12/2026)
- Migración inicial aplicada en el proyecto Supabase `mister158`; archivo renombrado a la versión remota `20261211124650`.
- `scripts/generar-verificacion-remota.js`: verificación de permisos e histórico en la base de datos real sin dejar cambios.

### Añadido (fase 2)
- Migración inicial de Supabase: `participantes`, `temporadas`, `temporada_participantes`, `tramos_penalizacion`,
  `jornadas`, `puntuaciones`, `penalizaciones`, `pagos`; esquema `private` con `administradores`, `auditoria` y `notas_pago`.
- RLS en todas las tablas: lectura pública; escritura solo con `private.es_admin()` (administrador + MFA `aal2`).
- RPC `publicar_jornada`, `importar_jornada_historica`, `anadir_puntos_historicos`; vistas `v_economia` y `v_bote`.
- Cierre de temporada con asignación de campeón por trigger; auditoría de todas las escrituras.
- Desactivación de participantes (D6/D8) que bloquea la publicación de jornadas.
- `app/js/datos/mapeo.js`: traducción entre el motor y Supabase.
- Pruebas pgTAP (seguridad, integridad, compatibilidad) y job de CI con la CLI de Supabase.

### Cambiado (fase 2)
- D7: los puntos admiten decimales exactos (centésimas enteras en el motor; `numeric` con 2 decimales en la BD).
- D5: la previsión separa penalizado real, bruto máximo teórico, previsión del campeón, neta para la cena y recaudado;
  sin líder único la previsión del campeón es indeterminada.

## Fases 0 y 1 (PR #1, 11/12/2026)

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

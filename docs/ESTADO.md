# Estado del proyecto

Última actualización: 22/12/2026 (J17 publicada).

## Hecho
- **Fases 0 y 1:** repositorio, documentación, CI y motor de reglas (PR #1).
- **Fase 2 (PR #2):** modelo relacional, RLS, administrador con MFA, auditoría, RPC, pruebas (67 JS + 111 pgTAP).
- **Puesta en marcha de Supabase (11/12/2026):**
  - Migración `20261211124650_esquema_inicial` aplicada en `mister158` (ref `pjpzotlljpzmbnauiqtg`, eu-west-3, Free).
    Texto idéntico al del repositorio (md5 verificado).
  - Mario registrado en `private.administradores`. Configuración de Auth hecha por Mario: registro desactivado, TOTP
    habilitado, Site URL.
  - Verificación en la base de datos real (`scripts/generar-verificacion-remota.js`, todo revertido, 0 filas residuales):
    anon y usuario ajeno no escriben (42501); admin con aal1 no escribe; admin con aal2 sí; `private` inaccesible por la
    API; importación de prueba del histórico J1–J15: 209,95 €, 12 acumulados correctos, J12 = 13,95 €, 0 puntuaciones.
  - Avisos de seguridad revisados (ver A12). NTL no se ha tocado.

- **Configuración de Mario (11/12/2026):** check «Migraciones, RLS y pgTAP» obligatorio en `main` y política de
  contraseñas reforzada en Supabase Auth.
- **Fase 3 (PR #4, aplicada el 11/12/2026 con autorización de Mario):** migración de datos
  `20261211131144_datos_temporada_2026_27`, generada desde el fixture por `scripts/generar-carga-temporada.js`
  (ver A13). Verificación en remoto:
  - 1 temporada 2026/27 activa, sin campeón, 38 jornadas: J1–J15 publicadas (históricas), J16–J38 pendientes.
  - 12 participantes, 12 en plantilla activos, tramos 5/4/3/2 €.
  - 61 penalizaciones, 61 claves distintas (sin duplicados). 14,00 € por jornada salvo J12 = 13,95 €.
  - Total 209,95 €. Acumulados: adri 28,15; pablo 26,65; david 22,00; rober 19,00; alex 18,50; jaco 17,50;
    tato 17,15; pepe 15,00; mario 14,00; mateo 12,50; pedro 10,50; becerra 9,00 €.
  - 0 puntuaciones (al leer, los puntos de J1–J15 salen NULL), 0 pagos, recaudado 0.
  - RLS (bloque revertido): anon lee 12 participantes y 61 penalizaciones pero no inserta, actualiza, borra ni lee
    auditoría (42501); un autenticado ajeno con aal2 no cambia nada; el administrador con aal1 no escribe (42501);
    con aal2 `es_admin()` es true, pero reimportar J1 se rechaza (P0001). Total intacto tras los intentos.
  - Migraciones: 2 en el repositorio y 2 en remoto con la misma versión y el mismo md5 de su texto.
  - Auditoría: 128 filas de la carga (rol `postgres`). 0 tablas sin RLS; 32 políticas en `public`.

## Estado actual de la base de datos
Remoto con la temporada 2026/27 cargada (J1–J15 sin puntos) y las tres migraciones aplicadas (la del panel,
`20261211144737_panel_administracion`, el 11/12/2026 con autorización de Mario, verificada: datos intactos, MFA
obligatoria para escribir). Mario aún no tiene factor TOTP: lo dará de alta en `#admin`.

- **Fase 4 (PR #6, fusionado; Pages activado por Mario el 11/12/2026):** diseño aprobado por Mario con correcciones (D10). Web pública definitiva en
  `app/` leyendo Supabase (A16), pruebas Playwright y lectura real en la CI, despliegue en Pages preparado (A17).
  Cobertura de las 33 funcionalidades en `docs/PROTOTIPO.md`.

- **Saldo negativo (D11) y sin sincronización (D12), 11/12/2026:** regla D11 en el motor, el editor (casilla SN), la
  importación y la exportación (`-4 SN`) y la web pública. Migración `20261211185453_saldo_negativo` **aplicada en
  `mister158`** con autorización de Mario (11/12/2026); texto idéntico al del repositorio (md5 sin el salto final).
  Verificación en remoto (bloque revertido, 0 filas residuales): 12 participantes, 38 jornadas, 15 publicadas,
  61 penalizaciones, bote 209,95 €, 0 puntuaciones, 0 pagos; 0 tablas sin RLS, 32 políticas, 0 `SECURITY DEFINER` en
  `public`; anon, otro usuario con aal2 y el admin con aal1 no escriben (42501); el admin con aal2 publica una J16 con
  tres saldos negativos (4 € cada uno, posiciones 10–12) y un 0 legítimo (9.º, 2 €), y guarda J1 con once 0
  legítimos y un 0 con saldo negativo sin tocar sus 14 €; `saldo_negativo` no booleano se rechaza (P0001) y sin la
  clave vale `false`. Avisos de Supabase sin cambios (A12). D12: sincronización automática con Mister descartada.

- **Procedimiento semanal (A20), 11/12/2026:** PR #9 fusionado; el despliegue de Pages falló por un error transitorio
  al leer el artefacto (A21) y se relanzó con éxito (commit `8fb322c`). Puntos J1–J15 (180) verificados con el
  motor y con un cálculo independiente: 0 discrepancias con las 61 penalizaciones; acumulados de penalización
  idénticos (209,95 €). Simulación completa en `mister158` con las RPC del panel (revertida, 0 filas residuales).

- **Jornadas parciales (D13), 11/12/2026:** aprobadas por Mario (PR #10). Migración
  `20261211194421_jornadas_parciales` **aplicada en `mister158`** con su autorización; datos intactos (180 puntos,
  61 penalizaciones, 209,95 €), 0 tablas sin RLS, 32 políticas, 0 `SECURITY DEFINER` en `public`.
  **J23 cargada como parcial** (captura de Mario; simulación idéntica a la vista previa; auditoría operación 665):
  192 puntos, bote sin cambios. La general (J1–J15 + J23 parcial) coincide punto por punto con la de Mister.
- **Despliegue de Pages (A21):** el disparo automático tras la CI de `main` falló dos veces con «No artifacts named
  github-pages». Causa: carrera entre subir el artefacto y listarlo en el mismo trabajo. Corregido separando
  empaquetado y despliegue; se verifica con el despliegue automático tras fusionar el PR que lo incluye. Si falla:
  lanzarlo a mano desde `main`, nunca «Re-run failed jobs».

- **Ficha de participante (11/12/2026, petición de Mario):** puntuación máxima y media (solo jornadas finalizadas) y
  sin texto al seleccionar una jornada pendiente en el gráfico. Sin migraciones.

- **Jornadas publicadas con el procedimiento semanal** (aprobación de Mario para cada una):
  - J16 (15/12/2026, auditoría operación 701): bote 223,95 €.
  - J17 (22/12/2026, auditoría operación 737): Jaco 2 €, Mateo 3 €, Pablo 4 €, Tato 5 €; bote 237,95 €. Verificado
    leyendo como anon: 216 puntuaciones, 69 penalizaciones, 17 jornadas publicadas; J23 sigue parcial.

## Siguiente paso propuesto
0. **J1–J15 cargadas (11/12/2026 19:21 UTC, autorización de Mario):** `operar-jornadas.js --modo aplicar` en
   `mister158`. Verificado (lectura como anon): 180 puntuaciones, 61 penalizaciones y 209,95 € intactos, acumulados de
   penalización iguales, Jaco J5 `0 SN`; auditoría: 180 filas de puntuaciones + 1 `operacion / claude-mcp` (id 637).
   Siguiente: J18 en adelante con el procedimiento semanal, y finalizar la J23 (parcial) cuando termine.
1. **Fase 5 (PR #7, fusionado; migración aplicada):** panel de administración (A18). Pendiente: Mario configura su
   TOTP y carga J1–J15 (`docs/ADMINISTRACION.md`).
2. Borrar la vista previa temporal del prototipo de la fase 4 (con confirmación de Mario).
3. **Fase 6:** cierre de temporada y pagos en la práctica; **fase 7:** operación (copias).

## Decisiones pendientes
- **D2:** desempate de la clasificación general.
- **D8:** regla de reparto si falta un participante.

## Limitaciones conocidas
- Puntos J1–J15 extraídos de una grabación de Mister por ChatGPT: el histórico solo confirma el orden de la cola de cada jornada.
- Plan Free: sin copias automáticas y pausa tras 7 días sin actividad (copia diaria prevista en la fase 7).

# Estado del proyecto

Última actualización: 11/12/2026.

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
- **Fase 3 (en PR):** migración de datos `20261211130451_datos_temporada_2026_27`, generada desde el fixture por
  `scripts/generar-carga-temporada.js` (ver A13): 12 participantes, temporada 2026/27 activa con 38 jornadas
  (J1–J15 publicadas como históricas, J16–J38 pendientes), tramos 5/4/3/2 € y 61 penalizaciones históricas
  (209,95 €). Sin puntuaciones ni pagos. Prueba pgTAP `04_datos_reales` (36 comprobaciones).

## Estado actual de la base de datos
Remoto: esquema creado y **sin datos de la liga** hasta aplicar la migración de la fase 3, que requiere autorización
expresa de Mario tras fusionar el PR. Mario aún no tiene factor TOTP registrado, así que hoy no puede escribir: es lo
esperado hasta el panel de administración.

## Siguiente paso propuesto
1. Aplicar en remoto la migración de la fase 3 (con autorización) y verificar los acumulados.
2. **Fase 4:** web pública de solo lectura y diseño visual (GitHub Pages + Playwright).
3. **Fase 5:** panel de administración con alta de TOTP, verificación y recuperación de acceso.

## Decisiones pendientes
- **D2:** desempate de la clasificación general.
- **D8:** regla de reparto si falta un participante.

## Limitaciones conocidas
- Sin puntuaciones J1–J15: no hay clasificación deportiva ni estadísticas de puntos hasta que se introduzcan.
- Plan Free: sin copias automáticas y pausa tras 7 días sin actividad (copia diaria prevista en la fase 7).

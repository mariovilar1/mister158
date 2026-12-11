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

## Estado actual de la base de datos
Esquema creado y **sin datos de la liga** (la importación real es la fase 3). Mario aún no tiene factor TOTP
registrado, así que hoy no puede escribir: es lo esperado hasta el panel de administración.

## Siguiente paso propuesto
**Fase 3 — Carga inicial:** temporada 2026/27, 12 participantes, tramos 5/4/3/2 € e histórico J1–J15 (sin puntos)
mediante una migración de datos generada desde el fixture, con verificación de los 12 acumulados y 209,95 €.

Después: **fase 4** (web pública) y **fase 5** (panel de administración con alta de TOTP, verificación y recuperación).

## Pendiente de Mario
1. Añadir el check «Migraciones, RLS y pgTAP» como obligatorio en el ruleset de `main`.
2. En Supabase, *Authentication → Sign In / Providers → Email*: longitud mínima de contraseña 12 o más y exigir
   minúsculas, mayúsculas, dígitos y símbolos (gratis; compensa no tener protección de contraseñas filtradas).

## Decisiones pendientes
- **D2:** desempate de la clasificación general.
- **D8:** regla de reparto si falta un participante.

## Limitaciones conocidas
- Sin puntuaciones J1–J15: no hay clasificación deportiva ni estadísticas de puntos hasta que se introduzcan.
- Plan Free: sin copias automáticas y pausa tras 7 días sin actividad (copia diaria prevista en la fase 7).

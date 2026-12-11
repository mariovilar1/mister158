# Estado del proyecto

Última actualización: 11/12/2026.

## Hecho
- **Fases 0 y 1:** repositorio, documentación, CI y motor de reglas (PR #1).
- **Fase 2 (PR #2, pendiente de revisión):**
  - Proyecto Supabase `mister158` creado (ref `pjpzotlljpzmbnauiqtg`, eu-west-3, plan Free, 0 €). Separado de NTL.
  - Migración inicial: modelo relacional, RLS, administrador con MFA, auditoría, RPC y vistas económicas.
  - Motor adaptado a D5 (previsión indeterminada) y D7 (puntos decimales exactos). D8 aplicado.
  - Pruebas: 67 unitarias (JS) y 111 pgTAP (seguridad 51, integridad 44, compatibilidad motor/BD 16).

## Pendiente de Mario
### En GitHub
1. Revisar y fusionar el PR de la fase 2.

### En Supabase (panel del proyecto `mister158`)
Los nombres de menú son los de la documentación vigente; si alguno no coincide, envía una captura.
1. **Authentication → Sign In / Providers**: desactivar *Allow new users to sign up*.
2. **Authentication → Users → Add user → Create new user**: tu correo y una contraseña robusta escrita solo ahí,
   con *Auto Confirm User* marcado. Pasa a Claude **solo el UUID** del usuario (no es secreto).
3. **Authentication → Multi-Factor**: comprobar que *TOTP (App Authenticator)* está habilitado.
4. **Authentication → URL Configuration**: *Site URL* `https://mariovilar1.github.io/mister158/`.
5. No crear claves secretas ni compartir la `service_role`/secret key. La app solo usará la clave publicable.

## Siguiente paso
1. Tras fusionar el PR 2: Claude aplica la migración al proyecto remoto y revisa los avisos de seguridad (advisors).
2. Con el UUID: Claude registra tu usuario en `private.administradores`.
3. **Fase 3 — Importación del histórico J1–J15** (sin puntos) mediante `importar_jornada_historica`.

## Decisiones pendientes
- **D2:** desempate de la clasificación general. Sin él no se puede cerrar una temporada con empate en cabeza.
- **D8:** regla de reparto si falta un participante. Sin ella no se publican jornadas con un desactivado.

## Limitaciones conocidas
- Sin puntuaciones J1–J15: no hay clasificación deportiva, líder ni estadísticas de puntos hasta que se introduzcan.
- Estadísticas (récords, rachas, comparador) pendientes para la fase 4.
- Plan Free: sin copias automáticas y pausa tras 7 días sin actividad (copia diaria prevista en la fase 7).

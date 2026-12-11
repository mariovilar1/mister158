# Normas para agentes que trabajen en MISTER 158

Este archivo es la fuente única de normas para cualquier agente (Claude u otros). `CLAUDE.md` lo importa.

## Antes de empezar
1. Lee `docs/ESTADO.md` (estado y siguiente paso) y `docs/DECISIONES.md`.
2. Si la tarea afecta a reglas de negocio, lee `docs/REGLAMENTO.md`.
3. No modifiques requisitos aprobados (`docs/ESPECIFICACION.md`, `docs/REGLAMENTO.md`) sin autorización de Mario.
4. Si Mario envía una captura de una jornada de Mister, sigue `docs/PROCEDIMIENTO-SEMANAL.md` al pie de la letra
   (vista previa con simulación revertida y aprobación explícita antes de escribir en `mister158`).

## Reglas de trabajo
- Trabaja en una rama y abre un pull request. `main` es producción; nunca se hace push directo.
- No des una tarea por terminada sin ejecutar `npm run check` y `npm test` en verde; si tocas SQL, también
  `scripts/db-local/ejecutar.sh` y la CI de base de datos.
- Cambios de esquema: una migración nueva en `supabase/migrations/` (nunca editar una ya aplicada en remoto), con
  pruebas pgTAP. Si cambia el motor o el fixture, regenera `node scripts/generar-prueba-compatibilidad.js`.
- Toda regla de negocio va en `app/js/dominio/` (puro, sin DOM ni red) y con pruebas en `tests/unit/`.
- Importes siempre en **céntimos enteros** (`Number.isSafeInteger`). Nunca `parseFloat` ni `toFixed` para dinero.
- Puntos: decimales exactos normalizados a centésimas con `puntosACentesimas`; nunca comparar floats sin normalizar.
- Un dato desconocido es `null` o ausencia de fila, **nunca un cero**. No inventes puntuaciones, resultados ni reglas.
- El histórico J1–J15 (`tests/fixtures/historico-2026-27.json`) es la fuente de verdad: no se recalcula ni se edita.
- Sin dependencias nuevas salvo justificación en `docs/DECISIONES.md`. Las de ejecución se copian al repo con versión fija (sin CDN).
- Al terminar una sesión: actualiza `docs/ESTADO.md` y `CHANGELOG.md`; registra decisiones nuevas en `docs/DECISIONES.md`.

## Seguridad
- Nunca escribas contraseñas, tokens ni claves secretas en el código, los commits o el chat.
- En el frontend solo la URL de Supabase y la clave publicable (`sb_publishable_…`). Nunca `service_role` ni claves secretas.
- RLS activado en todas las tablas expuestas. Escritura solo para el administrador (`private.es_admin()` + MFA `aal2`).
- Nada de contraseñas en `localStorage`. Sesión de Supabase Auth en `sessionStorage`.
- No construyas HTML con datos sin escapar (`textContent`, no `innerHTML`).
- No toques el proyecto NTL ni su base de datos.

## Operaciones que requieren autorización expresa de Mario
- Crear el proyecto de Supabase o aplicar migraciones en remoto.
- Cualquier operación destructiva (borrar datos, ramas, archivos en bloque) o que genere costes.
- Cambiar la configuración del repositorio (Pages, reglas de ramas, secretos).

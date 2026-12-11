# Estado del proyecto

Última actualización: 11/12/2026.

## Hecho
- **Fase 0:** repositorio, documentación base y CI (sintaxis + pruebas unitarias con cobertura).
- **Fase 1:** motor de reglas en `app/js/dominio/` con 55 pruebas unitarias. El fixture J1–J15 reproduce los 12
  acumulados y el total de 209,95 €.

## Pendiente de Mario (navegador)
1. Revisar y fusionar el pull request de las fases 0 y 1.
2. Proteger `main`: *Settings → Rules → Rulesets → New branch ruleset*; objetivo `main` (Default branch); activar
   *Restrict deletions*, *Block force pushes*, *Require a pull request before merging* y *Require status checks to pass*
   con el check **Sintaxis y pruebas unitarias**.
3. Activar Pages cuando llegue la fase 4: *Settings → Pages → Build and deployment → Source: GitHub Actions*.
4. Decidir D2 (desempate general) antes del cierre de temporada.
5. Confirmar o corregir las propuestas D4–D7 de `DECISIONES.md`.

## Siguiente paso
**Fase 2 — Base de datos:** migraciones (tablas, RLS, vistas, RPC, auditoría) probadas en CI con `supabase start` + pgTAP.
Crear el proyecto Supabase `mister158` y aplicar migraciones **solo con autorización expresa de Mario**
(ocupará su segundo y último proyecto gratuito).

## Limitaciones conocidas
- Sin puntuaciones J1–J15: no hay clasificación deportiva, líder ni estadísticas de puntos hasta que se introduzcan.
- Estadísticas (récords, rachas, comparador) aún no implementadas: se harán junto con la web pública (fase 4).
- El motor no implementa todavía desempate general (D2) ni gestión de altas y bajas a mitad de temporada (D6).

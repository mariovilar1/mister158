# MISTER 158

Aplicación web de la liga **MISTER 158** de Mister Fantasy Mundo Deportivo (12 participantes, temporada 2026/27):
clasificación deportiva y económica, histórico de jornadas, penalizaciones automáticas, estadísticas, pagos y temporadas.

> Estado: **fase 2 (base de datos y seguridad)**. Todavía no hay interfaz publicada. Ver [docs/ESTADO.md](docs/ESTADO.md).

## Arquitectura

| Pieza | Tecnología |
|---|---|
| Frontend | HTML5, CSS y módulos ES nativos, sin bundler (`app/`) |
| Lógica de negocio | `app/js/dominio/`: JavaScript puro, sin dependencias, importes en céntimos enteros |
| Datos y autenticación | Supabase (PostgreSQL + RLS + Supabase Auth con MFA), proyecto `mister158` (eu-west-3, Free) |
| Alojamiento | GitHub Pages, desplegado por GitHub Actions solo desde `main` — fase 4 |
| Calidad | GitHub Actions: sintaxis + `node --test` + pila de Supabase con pgTAP; Playwright en la fase 4 |

Coste objetivo: 0 €/mes.

## Estructura

```
app/js/dominio/        Motor de reglas (penalizaciones, clasificaciones, economía, cierre, previsión)
app/js/datos/          Traducción motor <-> filas y RPC de Supabase; fuente de datos y modelo de presentación
app/js/ui/             Vistas, gráficos SVG y utilidades de DOM seguras
app/css, app/fuentes, app/iconos   Estilos, tipografías e iconos alojados (sin CDN)
tests/unit/            Pruebas del motor (node --test)
tests/fixtures/        Datos reales verificados (histórico J1–J15)
supabase/migrations/   Migraciones SQL (esquema, RLS, RPC, auditoría)
supabase/tests/        Pruebas pgTAP de seguridad, integridad y compatibilidad
scripts/               Utilidades de CI sin dependencias y PostgreSQL local para iterar
docs/                  Especificación, reglamento, decisiones y estado
```

## Desarrollo

Requisitos: Node.js 22 o superior. La web y el motor no tienen dependencias; las pruebas de interfaz usan
`@playwright/test` (desarrollo, versión fija): `npm ci` y `npx playwright install chromium`.

```bash
npm test                # pruebas unitarias
npm run test:cobertura  # pruebas con informe de cobertura
npm run check           # sintaxis de todos los .js
npm run test:e2e        # pruebas de interfaz Playwright (Supabase simulado con el fixture)
node scripts/comprobar-supabase.js   # lectura real de Supabase (solo GET) y RLS para anon
scripts/db-local/ejecutar.sh   # migraciones + pgTAP en un PostgreSQL 16 local (requiere postgresql-16-pgtap)
```

La validación de referencia de la base de datos es la CI (`supabase db start` + `supabase test db`).

Flujo: rama de trabajo → pull request → CI en verde → fusión en `main` (producción).

## Documentación

- [Especificación](docs/ESPECIFICACION.md)
- [Reglamento](docs/REGLAMENTO.md)
- [Decisiones](docs/DECISIONES.md)
- [Panel de administración](docs/ADMINISTRACION.md)
- [Estado y siguientes pasos](docs/ESTADO.md)
- [Registro de cambios](CHANGELOG.md)
- Normas para agentes: [AGENTS.md](AGENTS.md) y [CLAUDE.md](CLAUDE.md)

## Ver la web en local

```bash
npm run servir   # sirve app/ como GitHub Pages en http://127.0.0.1:8158/ (lee Supabase real)
```

Sin conexión: cambiar temporalmente `fuente` a `'local'` en `app/js/config.js`, servir la raíz del repositorio
(`python3 -m http.server 8158`) y abrir `http://127.0.0.1:8158/app/`. No se publica así.

## Publicación

`main` se publica en GitHub Pages con `.github/workflows/pages.yml` cuando la CI de `main` termina en verde. Solo se
sube la carpeta `app/`. Empaquetado y despliegue van en dos trabajos (A21). Si un despliegue falla, se lanza de nuevo a mano
desde Actions → «Despliegue en GitHub Pages» → *Run workflow* (rama `main`); no uses «Re-run failed jobs».

# Registro de decisiones

Estados: **Aprobada** (por Mario), **Propuesta** (aplicada de forma reversible, pendiente de confirmar), **Pendiente**.

| # | Fecha | Decisión | Estado |
|---|---|---|---|
| D1 | 11/12/2026 | Redondeo de empates no exactos: hacia abajo a múltiplos de 0,05 €; el sobrante se pierde | Aprobada |
| D2 | — | Criterio de desempate en la clasificación general | Pendiente |
| D3 | 11/12/2026 | El histórico J1–J15 manda sobre el recálculo; se conserva tal cual | Aprobada |
| D4 | 11/12/2026 | Pagos y deudas individuales visibles públicamente; notas de pago y auditoría solo para el administrador | Propuesta |
| D5 | 11/12/2026 | Método de la previsión del bote | Propuesta |
| D6 | 11/12/2026 | Plantilla fija por temporada; durante la temporada solo se edita el nombre visible | Propuesta |
| D7 | 11/12/2026 | Puntos enteros con signo; empate = mismos puntos en la jornada | Propuesta |
| A1 | 11/12/2026 | Arquitectura del plan técnico (ES modules sin bundler, Pages vía Actions, Supabase Free) | Aprobada |
| A2 | 11/12/2026 | Motor de reglas puro en `app/js/dominio/` con `node --test`, sin dependencias | Aplicada |
| A3 | 11/12/2026 | Penalizaciones guardadas como instantánea al publicar cada jornada | Aplicada |
| A4 | 11/12/2026 | Acciones de GitHub fijadas por versión mayor (`@v5`), no por SHA | Aplicada |

## Detalle

### D1 — Redondeo
Coherente con el histórico de la J12 (1,65 € en lugar de 1,66 €). Alternativas descartadas: truncar al céntimo
(1,66 €) y reparto por mayor resto (exige un criterio arbitrario para el céntimo extra). La regla es un parámetro por
temporada (`regla.redondeo.multiploCent`), así que una temporada futura puede cambiarla sin tocar el histórico.

### D2 — Desempate general (pendiente)
Mientras no se decida, el motor no asigna campeón con empate en cabeza y bloquea el cierre (`empate_en_cabeza`).
Propuesta del plan: que el administrador fije el campeón a mano con un motivo registrado si el grupo lo acuerda.
**No implementada** hasta su aprobación.

### D3 — Histórico
Las jornadas importadas tienen `origen = historico`; `publicarJornada` las rechaza. Al añadir sus puntos se conservan las
penalizaciones y se devuelven las discrepancias con la regla actual para mostrarlas como aviso.

### D5 — Previsión del bote
- Bote bruto máximo = penalizado + 14 € × jornadas restantes (ignora pérdidas por redondeo: es un máximo).
- Exención prevista del líder = su penalizado + su media por jornada jugada × jornadas restantes (redondeo a la baja al céntimo).
- Bote previsto = bruto máximo − exención prevista. Sin líder único (sin puntos o empate en cabeza) no se descuenta a nadie.
Se muestra siempre rotulado como previsión.

### A3 — Instantánea de penalizaciones
Se guardan las penalizaciones calculadas al publicar, junto con el identificador de la regla. Editar una jornada
recalcula solo esa jornada. Así el histórico no cambia si cambia la regla y se pueden importar jornadas sin puntos.

### A4 — Versiones de acciones
El agente no puede consultar los SHA de repositorios ajenos desde su entorno. Se usan etiquetas de versión mayor de
acciones oficiales de GitHub (`actions/checkout`, `actions/setup-node`) con `permissions: contents: read` y
`persist-credentials: false`. Revisar si se añaden acciones de terceros: esas sí deben fijarse por SHA.

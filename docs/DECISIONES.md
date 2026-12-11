# Registro de decisiones

Estados: **Aprobada** (por Mario), **Propuesta** (aplicada de forma reversible, pendiente de confirmar), **Pendiente**.

| # | Fecha | Decisión | Estado |
|---|---|---|---|
| D1 | 11/12/2026 | Redondeo de empates no exactos: hacia abajo a múltiplos de 0,05 €; el sobrante se pierde | Aprobada |
| D2 | — | Criterio de desempate en la clasificación general | Pendiente |
| D3 | 11/12/2026 | El histórico J1–J15 manda sobre el recálculo; se conserva tal cual | Aprobada |
| D4 | 11/12/2026 | Importes individuales públicos; solo nombres o apodos; nada de correos, autenticación, notas, banca ni auditoría | Aprobada |
| D5 | 11/12/2026 | Previsión del bote con cinco magnitudes separadas; exención indeterminada sin líder único | Aprobada con ajustes |
| D6 | 11/12/2026 | Plantilla fija por temporada; desactivación excepcional sin borrar histórico ni consecuencias automáticas | Aprobada con ajustes |
| D7 | 11/12/2026 | Puntos decimales exactos (hasta 2 decimales, con signo); empate por igualdad exacta | Aprobada con ajustes |
| D8 | 11/12/2026 | Con un participante desactivado no se publican jornadas nuevas. Regla de fondo para abandonos | Medida aprobada; regla pendiente |
| D11 | 11/12/2026 | Saldo negativo: quien no puntúa por saldo negativo queda último a efectos de penalizaciones; varios, empatados en la cola | Aprobada |
| D12 | 11/12/2026 | Sin sincronización automática con Mister: puntos por el editor o la importación masiva | Aprobada |
| A1 | 11/12/2026 | Arquitectura del plan técnico (ES modules sin bundler, Pages vía Actions, Supabase Free) | Aprobada |
| A2 | 11/12/2026 | Motor de reglas puro en `app/js/dominio/` con `node --test`, sin dependencias | Aplicada |
| A3 | 11/12/2026 | Penalizaciones guardadas como instantánea al publicar cada jornada | Aplicada |
| A4 | 11/12/2026 | Acciones de GitHub fijadas por versión mayor (`@v5`), no por SHA | Aplicada |
| A5 | 11/12/2026 | Clasificaciones y estadísticas solo en el motor JS; en SQL solo vistas económicas | Aplicada |
| A6 | 11/12/2026 | Penalizaciones calculadas por el motor JS y validadas por la BD (plantilla completa, máximo por jornada) | Aplicada |
| A7 | 11/12/2026 | Puntos como `numeric` con CHECK de 2 decimales en vez de `numeric(10,2)` | Aplicada |
| A8 | 11/12/2026 | Campeón asignado por trigger de la BD al cerrar; nunca por el cliente | Aplicada |
| A9 | 11/12/2026 | CLI de Supabase en CI vía `npx supabase@3.6.0` (versión exacta) | Aplicada |
| A10 | 11/12/2026 | Proyecto Supabase `mister158` en eu-west-3 (París), plan Free, separado de NTL | Aplicada |
| A11 | 11/12/2026 | El nombre del archivo de migración usa la versión registrada en remoto (`20261211124650`) | Aplicada |
| A12 | 11/12/2026 | Avisos de Supabase aceptados: tablas `private` sin políticas (denegación total intencionada) y protección de contraseñas filtradas (solo plan Pro) | Aceptada |
| A19 | 11/12/2026 | Estado de saldo negativo como columna booleana de `puntuaciones`; funciones con la misma firma | Aplicada (remoto `20261211185453`) |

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

### D4 — Datos públicos (aprobada)
Lectura pública de `participantes` (id, nombre, iniciales), plantillas, jornadas, puntos, penalizaciones, pagos y las
vistas `v_economia`/`v_bote`. En el esquema `private` (no expuesto por la API): administradores, auditoría y notas de
pago. Ninguna tabla pública guarda correos ni datos de autenticación.

### D5 — Previsión del bote (aprobada con ajustes)
Se muestran por separado:
1. Penalizaciones acumuladas reales.
2. Bote bruto máximo teórico = acumulado + 14 € × jornadas restantes. Es un máximo: el redondeo de empates puede reducirlo.
3. Previsión de penalizaciones del campeón = acumulado del líder + su media por jornada jugada × jornadas restantes
   (céntimos redondeados a la baja). **Indeterminada** (`null`) si no hay líder único (sin puntos o empate en cabeza).
4. Previsión neta para la cena = 2 − 3; indeterminada si 3 lo es.
5. Dinero efectivamente recaudado.
Las previsiones se rotulan siempre como tales. Implementado en `app/js/dominio/prevision.js`.

### D6 / D8 — Plantilla y desactivación
`temporada_participantes.activo` (+ `desactivado_en`, `motivo_baja`). Nadie se elimina de una plantilla. Desactivar no
borra ni recalcula nada y queda en `private.auditoria`. Mientras haya un desactivado, `publicar_jornada` y el motor
(`ParticipanteDesactivadoError`) rechazan publicar jornadas nuevas; la consulta sigue disponible. Falta decidir la regla
de fondo (cómo se reparten las penalizaciones con menos participantes): **pendiente**, como D2.

### D7 — Puntos (aprobada con ajustes)
Motor: los puntos se normalizan a centésimas enteras (`puntosACentesimas`) desde número o texto; se rechazan valores con
más de 2 decimales o no exactos (p. ej. `0.1 + 0.2`). Las sumas y comparaciones se hacen en centésimas. `formatearPuntos`
no muestra decimales innecesarios (12 / 12,5 / 12,25). Base de datos: ver A7.

### A3 — Instantánea de penalizaciones
Se guardan las penalizaciones calculadas al publicar, junto con el identificador de la regla. Editar una jornada
recalcula solo esa jornada. Así el histórico no cambia si cambia la regla y se pueden importar jornadas sin puntos.

### A4 — Versiones de acciones
El agente no puede consultar los SHA de repositorios ajenos desde su entorno. Se usan etiquetas de versión mayor de
acciones oficiales de GitHub (`actions/checkout`, `actions/setup-node`) con `permissions: contents: read` y
`persist-credentials: false`. Revisar si se añaden acciones de terceros: esas sí deben fijarse por SHA.

### A5 — Dónde vive cada cálculo
El plan proponía vistas SQL de clasificación. Se descartan para no duplicar reglas (empates, posiciones, cambios) en dos
lenguajes. La base de datos expone hechos y totales económicos; el motor JS calcula clasificaciones, previsiones y
estadísticas. La prueba `03_compatibilidad` garantiza que ambos coinciden en los importes.

### A6 — Penalizaciones al publicar
El administrador ve la vista previa del motor y publica. `publicar_jornada` exige los puntos de toda la plantilla, que
cada participante sea de esa temporada (FK) y que la suma no supere los tramos. No recalcula en SQL la regla de empates.
Riesgo aceptado: un cliente modificado por el propio administrador podría enviar un reparto incorrecto dentro del máximo;
queda auditado.

### A7 — Tipo de los puntos
`numeric(10,2)` redondea en silencio (1,555 → 1,56). Se usa `numeric` con
`CHECK (puntos = round(puntos, 2) AND abs(puntos) < 100000000)`, mismo rango y precisión, pero rechaza el dato en lugar
de alterarlo. El RPC envía los puntos como texto decimal para que JSON no introduzca errores de coma flotante.

### A8 — Cierre de temporada
`UPDATE temporadas SET estado = 'cerrada'` dispara la validación: todas las jornadas publicadas, puntos completos y
líder único. El trigger asigna `campeon_id`; no se puede fijar a mano. Reabrir solo es posible sin pagos registrados.

### A11 — Versión de la migración
`apply_migration` registra su propia versión (`20261211124650`). El archivo se renombra para que el repositorio y
`supabase_migrations.schema_migrations` coincidan. Se comprobó que el texto aplicado es idéntico al del repositorio
(md5 `e7948db8a658c769eb83b03ed07ac55b`).

### A12 — Avisos de seguridad aceptados (11/12/2026)
- `rls_enabled_no_policy` (INFO) en `private.administradores` y `private.auditoria`: sin políticas = nadie accede por la
  API; solo el panel y las funciones internas. Es lo buscado.
- `auth_leaked_password_protection` (WARN): la comprobación contra HaveIBeenPwned solo existe en el plan Pro.
  Mitigación: contraseña larga y única, longitud mínima y caracteres exigidos en Auth, y MFA obligatorio para escribir.
- Rendimiento (INFO): índice no usado y FK `temporada_campeon_en_plantilla` sin índice: irrelevante con 12 participantes.

### A13 — Carga de la temporada 2026/27 (fase 3, 11/12/2026)
- **Migración de datos versionada**, no `seed.sql` (que solo se aplica en local): son datos de producción y deben
  quedar en el historial de migraciones. La genera `scripts/generar-carga-temporada.js` desde el fixture; la CI
  comprueba que no se ha editado a mano (`--comprobar`). El generador se niega a producir nada si el fixture no suma
  209,95 € o no son J1–J15 consecutivas.
- **Sin duplicados:** la migración aborta si ya existe la temporada o cualquiera de los participantes (por id o nombre);
  las claves primarias impiden además repetir penalizaciones. Una segunda ejecución se probó y se rechaza.
- **Autoverificación:** al final, la propia migración comprueba total, 12 acumulados, 0 puntuaciones, 0 pagos y 38
  jornadas; si algo no cuadra, se revierte entera.
- **Se crean las 38 jornadas:** J1–J15 publicadas con origen `historico` y sin `regla_id`; J16–J38 `pendiente`.
  `publicar_jornada` ya admite jornadas pendientes existentes.
- **Posiciones de las penalizaciones históricas:** `NULL` (desconocidas; no se deducen).
- **Iniciales:** 3 primeras letras del nombre en mayúsculas (MAR, TAT, ROB, PAB, PEP, PED, ADR, ALE, MAT, DAV, BEC,
  JAC). Dato de presentación, sin efecto en reglas; editable por el administrador.
- **`publicada_en` de J1–J15:** momento de la carga (no se conoce la fecha original y la columna no admite nulo en una
  jornada publicada). No se usa para ninguna regla.
- **Auditoría:** la carga se registra en `private.auditoria` con rol `postgres` y sin usuario.
- **Pruebas 01–03:** parten de un esquema vacío retirando los datos reales dentro de su transacción (con `ROLLBACK`
  final); la 04 verifica los datos reales sin tocarlos de forma permanente.
- **Versión remota:** `apply_migration` registró la versión `20261211131144`; el archivo se renombró para coincidir
  (texto idéntico, md5 `b9eead8ae61e68f1747185c3ed5a2d27`).
- **Puntos desconocidos:** la columna `puntos` es `NOT NULL`; lo desconocido es la **ausencia de fila** (regla del
  proyecto), que al leer con `LEFT JOIN` o en el motor (`puntuaciones: null`) aparece como NULL. Nunca un cero.

### A14 — Orden de triggers y RLS
En PostgreSQL los triggers `BEFORE` se ejecutan antes de comprobar el `WITH CHECK` de RLS. Por eso algunas escrituras
no autorizadas se rechazan con `P0001` (regla de negocio) en vez de `42501` (permiso). En ambos casos se rechazan; las
pruebas de permisos usan operaciones sin triggers bloqueantes para comprobar específicamente RLS.

### A15 — Prototipo de la web pública (fase 4, 11/12/2026)
- **Sin copias:** el prototipo es el código de `app/`. Para revisarlo desde el navegador se publica una vista previa
  temporal con esos mismos archivos; se elimina cuando Mario apruebe el diseño.
- **Fuente de datos del prototipo:** el fixture J1–J15 (idéntico a lo cargado en Supabase). La implementación
  definitiva leerá Supabase con la clave publicable y añadirá su host a `connect-src`.
- **Dependencias nuevas (copiadas al repositorio, versión fija, sin CDN):** fuentes Barlow y Barlow Condensed 5.3.0
  de Fontsource (OFL, solo subconjunto latino, 6 archivos, unos 134 KB) e iconos Lucide 1.76.0 (ISC, 35 iconos en un
  sprite). Motivo: identidad deportiva propia y CSP `'self'` sin terceros.
- **Navegación:** sustituida por D9 (4 apartados).
- **Estadísticas sin puntos:** solo las que dependen de penalizaciones (más y menos penalizado, rachas, jornadas
  penalizadas). «Más veces último» espera a los puntos: no se deduce de los importes (coherente con A13).
- **Racha sin penalización:** jornadas publicadas consecutivas sin importe; la actual se cuenta desde la última.
- **Exigible y pendiente** se muestran «al cierre» durante la temporada: dependen de la exención del campeón.

### D9 — Navegación y simplificación de la web pública (Mario, 11/12/2026)
- Apartados públicos: **Inicio, Clasificación, Jornadas y Estadísticas**. Se eliminan los apartados Economía y
  Reglamento.
- La información económica se integra en Inicio (bote) y Clasificación (pestaña de penalizaciones). Pagos, exenciones y
  liquidación aparecen solo al cierre de la temporada.
- El reglamento sigue en `docs/REGLAMENTO.md`; reglas, validaciones, base de datos y pruebas no cambian.
- Criterio: nada que no aporte información útil a los participantes; sin explicaciones del funcionamiento interno;
  avisos solo ante situaciones reales (por ejemplo, publicación en pausa por D8).


### D10 — Diseño definitivo de la web pública (Mario, 11/12/2026)
Mario aprueba la identidad visual, tipografía, colores, navegación y estructura del prototipo 1.1 con estas
correcciones, y autoriza el desarrollo definitivo de la fase 4:
- **Sin previsiones económicas en la interfaz**, ni ahora ni más adelante: se retiran el bote máximo a final de
  temporada y el gráfico de evolución del bote. El motor conserva el cálculo de D5 y sus pruebas.
- Inicio: el bote acumulado va dentro del marcador junto al progreso; sin «Sin cobrar» ni texto sobre el pago.
- Sin esqueletos de carga permanentes: estados vacíos compactos.
- Jornadas: casillas solo con número y estado; ganador de la jornada cuando haya puntos; el detalle, al seleccionarla.
- Estadísticas: jornadas penalizadas en coral (`--pen`) de forma coherente en toda la web, con leyenda.
- Clasificación: con puntos, la pestaña Puntos es la inicial; sin puntos se abre Penalizaciones.
- Gráficos de evolución deportiva y posiciones: cuando haya puntos.

### A16 — Lectura de Supabase en la web pública (fase 4)
- **REST directo (PostgREST) con `fetch`, sin `supabase-js`:** la web pública solo hace 6 GET con columnas explícitas.
  Evita una dependencia de ~100 KB. El panel de administración (fase 5) decidirá su cliente cuando necesite Auth.
- **Clave publicable** `sb_publishable_…` en `app/js/config.js`: es pública por diseño y solo tiene los permisos del rol
  `anon` (lectura limitada por RLS). Se envía solo como cabecera `apikey`; sin `Authorization`, sin cookies, sin sesión.
- **CSP:** `connect-src 'self' https://pjpzotlljpzmbnauiqtg.supabase.co`; el resto sigue en `'self'`.
- **Temporada:** la más reciente (`order=id.desc&limit=1`); las jornadas que falten se tratan como pendientes.
- **Errores:** si Supabase falla se muestra un aviso; nunca datos de reserva ni ceros.

### A17 — Pruebas de interfaz y despliegue (fase 4)
- **Dependencia de desarrollo:** `@playwright/test` 1.66.0 (Apache-2.0), versión fija con `package-lock.json`. No se
  despliega; solo la CI y el desarrollo la usan. Motivo: pruebas de interfaz exigidas por el proyecto.
- **Pruebas sin red externa:** la web se sirve como en Pages (`scripts/servidor-estatico.js`, raíz = `app/`) y las
  lecturas de Supabase se simulan con filas construidas desde el fixture real (`tests/fixtures/filas-supabase.js`).
  Cualquier otra petición externa hace fallar la prueba. Cubren 360/390/430 px en claro y oscuro, escritorio, datos,
  errores y seguridad (solo GET, clave publicable, almacenamiento, CSP). Los puntos de la prueba «con puntos» son
  sintéticos y solo existen en la prueba.
- **Lectura real en la CI** (`scripts/comprobar-supabase.js`): las mismas consultas contra el proyecto real, histórico
  J1–J15 idéntico al fixture, escritura anónima rechazada (401/403, con un cuerpo inválido a propósito) y esquema
  `private` inaccesible.
- **GitHub Pages:** `pages.yml` publica solo `app/` tras una CI verde de `main` (`workflow_run`), o a mano desde `main`.

### A18 — Panel de administración (fase 5, 11/12/2026)
- **Mismo sitio, carga diferida:** el panel vive en `#admin` y su código (`app/js/admin/`) solo se descarga al
  entrar. Sin servidor propio: Pages + Supabase.
- **Auth por REST sin `supabase-js`:** cliente mínimo de GoTrue (`admin/auth.js`): contraseña, alta/verificación TOTP,
  renovación y cierre. Motivo: sin dependencias de ejecución, CSP intacta y código auditable. Lo cubren pruebas
  unitarias y una prueba de integración real contra Supabase local en la CI.
- **Sesión:** tokens en `sessionStorage` (se pierde al cerrar la pestaña); nunca la contraseña. Renovación 60 s antes
  de caducar; si falla, la sesión se da por caducada y se pide entrar de nuevo.
- **MFA obligatorio para escribir:** lo impone la base de datos (`private.es_admin()` exige `aal2`); el panel lleva a
  la pantalla de código o de alta si la sesión es `aal1`.
- **Escrituras verificadas:** un `UPDATE`/`DELETE` que RLS filtra devuelve 0 filas sin error; el panel lo trata como
  fallo (`return=representation`), nunca como guardado.
- **Funciones nuevas** (migración `20261211144737_panel_administracion`): `es_administrador()`, `leer_auditoria()`
  (lee `private.auditoria` a través de una función `SECURITY DEFINER` en `private` que exige admin con MFA; en
  `public` sigue sin haber ninguna `SECURITY DEFINER`) y `crear_temporada()` (atómica, solo con la anterior cerrada).
- **Importación masiva:** pegar desde Excel o CSV (`dominio/importacion.js`). Celda vacía = dato que falta; una
  jornada incompleta no se guarda. En las históricas se guardan los puntos y se conservan las penalizaciones (D3),
  mostrando discrepancias.
- **Recuperación de acceso:** desde el panel de Supabase (contraseña y factores), no desde la web: evita un canal de
  recuperación atacable. Se recomienda un segundo dispositivo TOTP de respaldo.
- **Tras publicar** el editor pasa a la siguiente jornada pendiente (la operación más frecuente).

### D11 — Saldo negativo (Mario, 11/12/2026)
Cuando Mister indica que un participante tiene saldo negativo y no puntúa, ocupa la última posición a efectos de
penalizaciones, sea cual sea su puntuación. Si son varios, empatan entre sí en las últimas posiciones y se aplica el
reparto y redondeo de siempre (D1): 1 → 5 €; 2 → 4,50 €; 3 → 4 €; 4 → 3,50 €; 5 → 2,80 € cada uno. Los demás se
ordenan por puntos. La clasificación general usa los puntos efectivos que contabiliza Mister.
- Numeración: D9 ya era la simplificación de la navegación pública.
- Se distinguen cuatro cosas: **puntos efectivos** (los que se guardan y suman en la general), **estado de saldo
  negativo** (`saldoNegativo` / `saldo_negativo`), **posición para penalizar** (`posicionesDeJornada`, la misma que
  muestra la clasificación de la jornada) y **puntos de la plantilla**, que no se registran porque Mister no los
  muestra cuando el participante no puntúa. Un 0 legítimo y un «no puntúa» se distinguen por el estado, nunca por
  los puntos.
- Motor: `gruposDePosicion`, `posicionesDeJornada`, `calcularPenalizaciones` y `clasificacionJornada`. El
  identificador de regla no cambia: sin marcas de saldo negativo el resultado es idéntico al anterior.
- Panel: casilla «SN» por participante en el editor; en la importación, celda `-4 SN`; la exportación CSV usa la
  misma marca. Web pública: etiqueta «SN» en la clasificación de la jornada.
- No altera el histórico J1–J15 (D3): en las jornadas históricas se guardan los puntos y el estado, y las
  penalizaciones originales se conservan.

### D12 — Sin sincronización automática con Mister (Mario, 11/12/2026)
Se estudió leer Mister con sus endpoints internos (informe: https://claude.ai/artifact/WWMHY6SUUKiqZPrQapFemf). Mario
lo descarta: el riesgo para la cuenta, la posible suspensión y el mantenimiento de una integración no oficial no
compensan 12 puntuaciones por semana. Los puntos se introducen con el editor o con la importación masiva (Mario
extrae los datos de capturas de Mister). No se conserva código de sincronización ni gestión de sesiones externas.

### A19 — Saldo negativo en la base de datos (11/12/2026)
Migración `20261211185453_saldo_negativo`: columna `puntuaciones.saldo_negativo boolean not null default false` y
`publicar_jornada` / `anadir_puntos_historicos` con la misma firma, que leen `saldo_negativo` de cada elemento (si
falta, `false`; si no es booleano, error). Así la web y el panel anteriores siguen funcionando con la migración ya
aplicada. Al revés no: la web nueva lee la columna, por lo que la migración se aplicó antes de fusionar (11/12/2026,
autorizada por Mario; versión remota `20261211185453`, nombre del archivo igualado según A11). Prueba pgTAP 06.

### A20 — Registro de jornadas por Claude con el conector de Supabase (11/12/2026)
Petición de Mario: enviar solo la captura de cada jornada y aprobar. Procedimiento en `docs/PROCEDIMIENTO-SEMANAL.md`.
- **Vía elegida:** `scripts/operar-jornadas.js` genera un bloque SQL que (1) comprueba como `postgres` que la base de
  datos está como el motor supone (temporada activa, plantilla, tramos, las 61 penalizaciones históricas, jornada sin
  puntos salvo `--corregir`); (2) llama a **las mismas RPC que el panel** (`publicar_jornada`,
  `anadir_puntos_historicos`) como `authenticated` con las claims del administrador y `aal: aal2`, de modo que se
  aplican `es_admin()`, RLS, disparadores, validaciones y auditoría por fila; (3) añade una fila
  `private.auditoria` (`tabla = operacion`, `accion = claude-mcp`, `rol = claude-mcp`) con la aprobación de Mario;
  (4) verifica puntos, saldo negativo y penalizaciones contra lo calculado por el motor y revierte todo si algo
  difiere. Modo `simular` termina siempre en rollback. Sin lógica de negocio nueva: el script solo usa `dominio/` y
  `datos/mapeo.js`. Sin migraciones.
- **Riesgo residual (honesto):** el conector de Supabase ejecuta SQL con privilegios de propietario. Las claims
  `aal2` del bloque las **afirma** Claude, no las prueba un TOTP: esta vía **no** pasa una MFA real. Lo que protege
  es la cuenta de Supabase de Mario (con su propio 2FA), la autorización OAuth del conector y la aprobación de Mario
  en el hilo. No es una capacidad nueva (el conector ya podía escribir cualquier cosa, también saltándose las RPC);
  la decisión es usarla solo por esta ruta y con estas comprobaciones. Supabase recomienda no conectar su MCP a
  producción; aquí se acepta porque los datos no son sensibles y se compensa con simulación previa, aprobación
  explícita y auditoría. Riesgos: inyección de instrucciones (las capturas son datos), error de lectura de la captura
  (vista previa y doble lectura) y alcance del conector (ver mejora siguiente).
- **Mejora recomendada a Mario:** limitar el conector al proyecto `mister158` para que NTL quede fuera de su alcance
  (la documentación de Supabase admite `project_ref` en la URL del servidor MCP; depende de que el conector de
  Claude permita configurarlo).
- **Distinción en la auditoría:** las filas por tabla llevan el `usuario` de Mario y `rol = authenticated`, igual que
  el panel; la fila `operacion / claude-mcp` de la misma transacción (misma `fecha`) identifica el lote.
- **Alternativas descartadas:** usuario técnico con TOTP (obligaría a guardar el secreto TOTP: prohibido); clave
  `service_role` o Edge Function con secreto (credenciales nuevas que custodiar); escritura directa en tablas (se
  salta las RPC).

### D13 — Jornadas parciales (Mario, 11/12/2026)
Tres estados de jornada: **pendiente** (sin puntos), **parcial** (puntos provisionales) y **publicada** (= finalizada:
puntos definitivos y penalizaciones). Las parciales cuentan en la clasificación general (con aviso «Incluye Jxx
provisional») y no cuentan en penalizaciones, bote, economía, estadísticas ni rachas. Puede haber varias a la vez y no
es exclusivo de la J23. Se pueden corregir mientras sean parciales; al finalizar, los definitivos sustituyen a los
provisionales sin duplicarse. Con parciales no se cierra la temporada. Regla en `docs/REGLAMENTO.md` §6.
- **Implementación mínima** (migración `jornadas_parciales`): valor `parcial` en `jornadas.estado`; el disparador de
  `puntuaciones` acepta parciales y el de `penalizaciones` sigue exigiendo `publicada`; disparador
  `jornadas_estado_coherente` (una no publicada no tiene penalizaciones; una pendiente no tiene puntos); RPC
  `guardar_jornada_parcial` (`SECURITY INVOKER`, `es_admin()` + `aal2`, auditoría por disparadores). Sin tablas
  nuevas, sin cambios en RLS, MFA, `publicar_jornada` (ya sustituye los puntos al publicar), vistas económicas (ya
  filtran `publicada`) ni cierre (ya exige todas publicadas). J1–J15 no se tocan: la RPC rechaza las históricas.
- **Compatibilidad:** la web y el panel publicados antes de esta versión ven una parcial como no publicada (sin
  romperse): no muestran sus puntos y pueden finalizarla con «Publicar jornada».
- **Motor:** `ESTADO`, `guardarJornadaParcial`, `tienePuntosParciales`; `clasificacionGeneral` suma parciales
  (`provisional`, `jornadasParciales`); `clasificacionJornada` marca `provisional`; `validarCierre` añade
  `jornadas_parciales`. Panel: «Guardar como parcial» / «Actualizar parcial» / «Finalizar jornada».
  `operar-jornadas.js --parcial`.

### A21 — Despliegue de Pages en dos trabajos (11/12/2026)
- **Síntoma:** tras fusionar los PR #9 y #10, `pages.yml` (disparado por `workflow_run`) falló en «Desplegar» con
  «No artifacts named "github-pages" were found for this workflow run»; el lanzamiento manual funcionó.
- **Causa raíz (registros de las ejecuciones 48853695096 y 48860516584):** `upload-pages-artifact` subió y finalizó el
  artefacto, y `deploy-pages`, en el mismo trabajo, pidió la lista de artefactos ~0,25–0,35 s después y obtuvo
  «Found 0 artifact(s)»; el artefacto sí existe en la ejecución. Mismo runner, mismas versiones de acciones y mismo
  workflow que las ejecuciones correctas de las 14:16–14:56 («Found 1»): es una condición de carrera con la
  consistencia eventual del servicio de artefactos, no un fallo de permisos ni de configuración. El reintento del
  trabajo fallido empeora el caso («Found 2»: el artefacto del primer intento sigue en la ejecución y `deploy-pages`
  exige exactamente uno), por eso solo funcionaba un lanzamiento nuevo.
- **Corrección:** separar `empaquetar` (checkout + `upload-pages-artifact`, solo `contents: read`) y `desplegar`
  (`needs: empaquetar`; `configure-pages` + `deploy-pages`, con `pages: write` e `id-token: write` y entorno
  `github-pages`), el esquema de los flujos de ejemplo de GitHub. El cambio de trabajo da tiempo a que el artefacto
  sea visible. Mismo disparo, misma condición (CI verde de un push a `main` o manual desde `main`), sin tocar la CI ni
  las protecciones; además el trabajo con permiso de escritura en Pages ya no ejecuta el código del repositorio.
- **Límite:** reduce la carrera, no la elimina por contrato de GitHub. Si vuelve a fallar: lanzar el flujo a mano
  (Actions → Despliegue en GitHub Pages → Run workflow, rama `main`); **no** usar «Re-run failed jobs».

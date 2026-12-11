# Especificación de MISTER 158

Requisitos aprobados por Mario el 11/12/2026. Plan técnico: https://claude.ai/artifact/X8c9mVwbpq3xVAhZBqcdSA

## 1. Objetivo y usuarios

Aplicación web, accesible por una URL compartida en el grupo de WhatsApp, optimizada para móvil y reutilizable en
futuras temporadas.

| Rol | Acceso |
|---|---|
| Participante (anónimo) | Solo lectura, sin registro |
| Administrador (Mario, único) | Supabase Auth con MFA; escritura |

## 2. Datos de la liga 2026/27

- 12 participantes: Mario, Tato, Rober, Pablo, Pepe, Pedro, Adri, Alex, Mateo, David, Becerra, Jaco.
- 38 jornadas; 15 disputadas a 11/12/2026.
- Penalizaciones J1–J15 conocidas (total 209,95 €). Puntuaciones J1–J15 **desconocidas**: no se inventan ni se rellenan con ceros.
- Puntos: decimales exactos con hasta 2 decimales y signo (D7). En pantalla, sin decimales innecesarios.

## 3. Apartados

Inicio · Clasificación · Jornadas · Estadísticas (D9, 11/12/2026). Panel de administración con acceso separado.

- **Inicio:** progreso de temporada, bote acumulado, resumen de la clasificación y última jornada.
- **Clasificación:** selector entre clasificación general por puntos y penalizaciones económicas.
- **Jornadas:** histórico y resultados de cada jornada.
- **Estadísticas:** récords, rachas, evolución y comparador.
- Fichas de participante accesibles desde cualquier nombre.

La economía se integra en esos apartados. Pagos, exenciones y liquidación se muestran solo al cierre de la temporada.
El reglamento se conserva en la documentación interna (`REGLAMENTO.md`), sin pantalla pública.

## 4. Funcionalidades

**Inicio y clasificación:** clasificación general por puntos; clasificación económica; bote acumulado (la previsión final no se muestra en la web pública, D10);
diferencia con el líder; resumen de la última jornada; cambios de posición respecto a la jornada anterior.

**Jornadas:** histórico de las 38 jornadas; puntuaciones individuales; cálculo automático de penalizaciones y empates.

**Perfiles:** evolución de puntos, posiciones y penalizaciones; media por jornada; mejor y peor jornada; jornadas ganadas;
rachas sin penalizaciones.

**Estadísticas de la liga:** récord de puntos en una jornada; más y menos penalizado; más victorias; más últimas posiciones;
comparador entre dos participantes.

**Economía:** penalizaciones acumuladas; previsión del bote descontando al líder (calculada por el motor, sin mostrarse en la web pública, D10); registro de pagos al final; exención
automática del campeón. Se distinguen penalizado real, bote bruto máximo teórico, previsión de penalizaciones del campeón
(indeterminada sin líder único), previsión neta para la cena y dinero recaudado (D5).

**Administración:** acceso protegido; introducción de puntos por jornada; edición de jornadas anteriores; gestión de
participantes y temporadas; exportación de datos.

Gestión semanal esperada: introducir los 12 puntos, revisar las penalizaciones calculadas y publicar.

## 5. Reglas de negocio

Ver [REGLAMENTO.md](REGLAMENTO.md). Implementadas en `app/js/dominio/`.

## 6. Identidad visual

Sport Premium; negro y verde lima; modo claro y oscuro seleccionable; mobile-first; avatares con iniciales; tipografía
deportiva y moderna alojada en el repositorio; gráficos interactivos y legibles; la clasificación deportiva es el elemento principal.

## 7. Seguridad

- Acceso anónimo exclusivamente de lectura; registro público desactivado en Supabase Auth.
- RLS en todas las tablas expuestas; escritura solo para el administrador autorizado (no cualquier autenticado).
- Sin claves privadas ni `service_role` en el frontend; sin contraseñas en `localStorage`; sin credenciales en el chat.
- Datos administrativos sensibles separados de los públicos (esquema `private`).
- Públicos solo nombres visibles o apodos e importes (D4). Nunca correos, datos de autenticación, notas privadas, datos
  bancarios ni auditoría.
- Operaciones administrativas: administrador registrado en `private.administradores` **y** sesión con MFA (`aal2`).
- No se modifica ni se reutiliza NTL ni su base de datos.

## 8. Fuera de alcance inicial

- Integración con la API de Mister Fantasy.
- Servicios de pago.

## 9. Pruebas obligatorias

Penalizaciones normales · empates de dos o más · empates con posiciones no penalizadas · redondeo · cierre de temporada ·
exención del campeón · edición de jornadas anteriores · conservación del histórico · ausencia de puntuaciones ·
accesos no autorizados (fase 2) · separación entre temporadas.

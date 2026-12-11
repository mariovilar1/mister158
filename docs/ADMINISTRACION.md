# Panel de administración (fase 5)

Acceso: enlace **Administración** al pie de la web (`#admin`). Solo la cuenta de Mario (registrada en
`private.administradores`) puede escribir, y únicamente con la verificación en dos pasos (TOTP, sesión `aal2`).
Las comprobaciones las hace la base de datos (RLS y funciones); el panel solo guía.

## 1. Primer acceso y configuración del TOTP (una vez)
1. Ten a mano una app de autenticación en el móvil (Google Authenticator, Microsoft Authenticator, 1Password…).
2. Abre la web publicada → **Administración** → escribe tu correo y tu contraseña de Supabase Auth.
3. Como aún no tienes dispositivo, aparece **Configura la verificación en dos pasos** con un código QR.
4. Escanéalo con la app (o escribe la clave que aparece debajo) y escribe el código de 6 cifras → **Activar**.
5. Entras en el panel. Desde ese momento, cada acceso pide contraseña y código.
6. Recomendado: en **Liga → Seguridad → Añadir otro dispositivo**, da de alta un segundo dispositivo de respaldo.

Notas:
- Al activar el TOTP, Supabase cierra las demás sesiones abiertas.
- La sesión vive en `sessionStorage`: se cierra al cerrar la pestaña. La contraseña no se guarda en ningún sitio.
- Si la sesión caduca, el panel lo indica y pide entrar de nuevo. No se guarda nada a medias.

## 2. Introducir resultados (operación habitual)
Vía habitual desde el 11/12/2026: enviar la captura a Claude y aprobar la vista previa (`docs/PROCEDIMIENTO-SEMANAL.md`).
El panel sigue siendo la alternativa completa:

1. **Jornadas** abre directamente la próxima jornada pendiente.
2. Escribe los puntos de los 12 (admite decimales con coma: `38,5`; negativos: `-3`). Si Mister indica «Saldo
   negativo, no puntúa», escribe sus puntos y marca la casilla **SN**: queda último a efectos de penalizaciones (D11).
3. Mientras escribes ves la posición y la penalización de cada uno y el total de la jornada.
4. **Publicar jornada**. La web pública se actualiza al momento (clasificaciones y estadísticas).
5. **Jornada parcial (D13):** con partidos adelantados, **Guardar como parcial** registra puntos provisionales (cuentan
   en la general, sin penalizaciones). **Actualizar parcial** los corrige y **Finalizar jornada** publica los
   definitivos, que sustituyen a los provisionales.
6. Para corregir una jornada ya publicada, elígela en la tira de números y pulsa **Guardar cambios**: el panel pide
   confirmación antes de sustituir los resultados.

## 3. Cargar los puntos de J1–J15 de una vez
1. Pulsa **Importar** → **Copiar cabecera** y pégala en la primera fila de una hoja de Excel.
   Formato: `Jornada | Adri | Alex | …` (una fila por jornada: `J1`, `J2`…). También vale al revés: una fila por
   participante y una columna por jornada, o un CSV con `;`.
2. Rellena los puntos, selecciona la tabla en Excel, cópiala y pégala en el cuadro del panel.
3. **Revisar** muestra, para cada jornada, qué se hará y si los puntos no cuadran con las penalizaciones históricas.
   Saldo negativo (D11): si Mister marca «Saldo negativo, no puntúa», escribe los puntos que muestra Mister seguidos
   de `SN` (`-4 SN`). Sin la marca, un 0 es una puntuación normal.
4. **Guardar**: en J1–J15 se guardan los puntos y **se conservan siempre las penalizaciones originales** (D3). Las
   discrepancias se muestran, nunca se sobrescriben. Una jornada con algún dato vacío o inválido no se guarda.

## 4. Gestión de la liga (pestaña Liga)
- **Participantes:** cambiar el nombre visible; desactivar/reactivar (D8: mientras haya alguien desactivado no se
  publican jornadas nuevas; no se borra ni recalcula nada).
- **Temporada:** el cierre solo se habilita con las 38 jornadas publicadas, con puntos y con un líder único (D2
  pendiente: con empate en cabeza no se puede cerrar). Al cerrar, la base de datos fija el campeón y su exención.
- **Pagos:** solo con la temporada cerrada. Registrar o borrar pagos (con confirmación).
- **Nueva temporada:** solo con la anterior cerrada. Copia la regla y los tramos.
- **Exportar:** copia completa en JSON y resultados en CSV (para Excel).
- **Registro de auditoría:** últimos cambios (quién no se muestra: solo hay un administrador).

## 5. Recuperación del acceso
- **Contraseña olvidada:** Supabase → proyecto `mister158` → *Authentication → Users* → tu usuario → *Send password
  recovery* (o *Reset password*). No hay recuperación por correo desde la web: así nadie puede pedirla por ti.
- **Móvil perdido sin dispositivo de respaldo:** Supabase → *Authentication → Users* → tu usuario → sección
  *Multi-Factor Authentication* → borrar el factor. En el siguiente acceso el panel vuelve a mostrar el alta con QR.
- Ambas operaciones requieren tu cuenta de Supabase (con su propia verificación), que es la llave maestra.

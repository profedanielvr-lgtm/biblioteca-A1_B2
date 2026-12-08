# Seguimiento docente por grupo

En **Administración → Seguimiento del grupo** aparece un ejemplo con datos ficticios. El mismo panel, en un entorno donde esté habilitado el uso de cuentas reales, permite crear un grupo con nombre y duración, compartir su invitación con el alumnado y guardar por separado la clave docente del grupo. Son credenciales distintas: una invitación nunca abre los informes. La contraseña general del panel tampoco basta para abrir un grupo ajeno.

El alumno entra en **Mi cuenta** y se incorpora expresamente con su invitación. La incorporación no es necesaria para practicar en la biblioteca, no incluye actividad anterior y puede revocarse sin borrar su historial. Cada cuenta puede compartir con un grupo a la vez. Un grupo puede durar hasta 90 días. Cerrar el grupo revoca el acceso, borra sus vinculaciones y no modifica los perfiles personales.

El panel consulta únicamente a los inscritos de ese grupo, en páginas de diez. De cada cuenta muestra el código declarado, fechas de actividad por día, recuentos separados, temas públicos, mazos del catálogo y puntuaciones de pruebas recientes. Distingue cuenta no sincronizada, sin actividad y error de lectura. Solo toma los últimos 30 días desde la incorporación. No muestra búsquedas, visitas pasivas, tiempo de navegación, PIN, borradores, notas, nombres ni respuestas literales. No envía calificaciones a Canvas ni acredita un nivel MCER. Los recuentos de actividades distintas no se suman como si fueran una nota.

## Antes de activarlo con cuentas reales

La API del Site solo habilita las nuevas rutas para cuentas reales si `BIBLIO_GROUP_PROGRESS_ENABLED=true`. No lo activa el HTML ni la casilla de incorporación. La selección de participar es un control de la interfaz, no una determinación de la base jurídica. Confirmar con Fontys la finalidad, base aplicable, información al alumnado, responsables, docentes autorizados, gestión de credenciales, conservación y canal de derechos antes de activar. Revisar especialmente la cuenta docente compartida y la política de recuperación de cuentas anterior a esta función. El diseño no importa automáticamente el historial personal ni concede acceso a otros grupos.

No se duplican perfiles ni resúmenes; se calculan cuando se consultan. Se conservan los metadatos de grupo y vinculación necesarios. La caducidad impide la consulta; el docente puede cerrar y eliminar las vinculaciones con la clave del grupo, incluso después de caducar. La producción requiere un procedimiento de limpieza de grupos vencidos acorde a la retención acordada.

Validación: pruebas con D1/R2 simulados y perfiles ficticios. Incluye autorización, separación de grupos, no retroactividad, contenido privado excluido, salida y cierre. La ruta pública de disponibilidad solo devuelve un booleano y no consulta ningún perfil.

# Conservación del progreso y de las pruebas formativas

Versión inicial: 2026.12.08-progress-persistence. Seguimiento: 2026.12.08-progress-download.

## Problemas observados y corregidos

La práctica de las fichas recuperaba el texto, pero reconstruía todos los resultados con result=null. Esto devolvía a cero el contador de respuestas correctas, aunque existieran intentos en el historial. Ahora se conserva el estado comprobado, el texto y los intentos; se vuelve a calcular la corrección con el contenido vigente, solo si hay una comprobación guardada para ese mismo texto. Editar o reiniciar una respuesta invalida la comprobación visible sin borrar el historial.

ProfileStore escribía su copia completa sin fusionar cambios de otras pestañas. Ahora añade los intentos y las evidencias por identificador, rechaza conflictos y conserva los temas estudiados. Los objetos de perfil mantienen su identidad durante la actualización para que las vistas y las sesiones abiertas no escriban en objetos desactualizados. Las notificaciones storage y el retorno a la pestaña recuperan los cambios; no cambian de estudiante ni interrumpen la edición o una prueba abierta.

Se añade un registro local independiente y acumulativo de cambios de progreso, intentos y evidencias. Permite reconstruir resultados si una pestaña antigua reemplaza la instantánea compartida. No se eliminan los registros originales ni se cambia la clave histórica la-biblioteca-profiles-v1. Los perfiles y copias existentes siguen admitiéndose. La selección de perfil explícita se respeta frente a guardados de fondo de otras pestañas.

El intento se conserva de forma síncrona en el perfil antes de depender de la escritura asíncrona del archivo secundario. Se intenta además archivar aunque falle la copia del perfil. Si falla solo el archivo secundario y el perfil está guardado, se mantiene esa copia. El historial puede mostrar resultados del archivo aunque no consiga actualizar el perfil.

Las pruebas terminadas muestran el resultado guardado al reabrirse. Preparar otro intento inicia una nueva prueba sin borrar las anteriores. Los borradores pendientes continúan en el punto guardado.

La restauración de lectura desde la nube fusiona respuestas por sus fechas individuales. Una versión antigua no vuelve a introducir la corrección de un texto que ya ha cambiado. La sesión de acceso a la nube sigue siendo independiente de la conservación local de los datos.

## Uso y límites

El historial completo necesita un perfil activo. La interfaz indica si se guarda para ese perfil, si falta abrirlo o si ha fallado el almacenamiento. La práctica de consulta sin perfil conserva respuestas locales, pero no se presenta como un historial personal completo.

La conservación local sirve al recargar, cerrar y volver a abrir, o usar otra pestaña del mismo navegador y origen. Cambiar de navegador, dispositivo u origen, usar navegación privada o borrar datos del navegador no equivale a abrir otra pestaña. Para cambiar de dispositivo hace falta la cuenta en la nube existente o una copia exportada. El código de estudiante por sí solo no autentica una cuenta ni recupera datos que nunca se guardaron. La actualización no inventa ni promete recuperar información ya borrada.

Se mantienen las claves y los permisos existentes. No se cambian credenciales, reglas del servidor ni acceso a datos de otros estudiantes. Los datos locales siguen siendo visibles para quienes comparten ese navegador; para una cuenta con contraseña se utiliza la función en la nube existente.

## Validación

Pruebas de recarga inmediata, nuevas instancias y pestañas desactualizadas, historial de pruebas, reintentos, borradores, aislamiento entre estudiantes, recuperación acumulativa, cuotas o bloqueos, conflictos, combinación de lectura en nube y edición autónoma.

Comprobación real en navegador sobre un origen local de prueba: dos respuestas correctas mantienen 2 de 2 y un progreso del bloque del 9 % tras recargar y abrir otra pestaña; Mi historial mantiene dos intentos con un 100 % de aciertos. También se ha finalizado una prueba formativa de diez preguntas con un perfil ficticio y se ha comprobado que reaparece como resultado guardado tras recargar y en otra pestaña. No se modifican datos reales de estudiantes.

Referencia técnica consultada: https://developer.mozilla.org/en-US/docs/Web/API/Window/storage_event


## Seguimiento

Al volver a elegir explícitamente un perfil en una pestaña abierta, se recupera ese perfil en la próxima pestaña, aunque otra pestaña haya seleccionado previamente uno distinto. Las pestañas ya abiertas conservan su propio perfil. Las actualizaciones de progreso en segundo plano no cambian la siguiente selección.

Al elegir «Preparar otro intento» se guarda el nuevo borrador de inmediato, incluso antes de responder, y el resultado previo queda en el historial.

La compilación de Node y la de Python vuelven a generar el ZIP a partir del mismo HTML autónomo recién compilado. La prueba de distribución verifica que el HTML del ZIP sea idéntico byte a byte; así la descarga no vuelve a entregar una versión anterior.

Comprobación de seguimiento en Chromium con perfiles ficticios: dos respuestas correctas se conservaron al recargar y abrir otra pestaña; la última elección explícita se usó en una tercera; una prueba A1 quedó guardada con 10/10; un reintento recién iniciado se restauró vacío sin borrar esa nota. Se comprobaron también las 20 opciones del conjugador, la descarga de un PDF válido y la lectura del historial desde la edición autónoma en el mismo origen. Las peticiones externas se bloquearon; no se usó la base de datos real.

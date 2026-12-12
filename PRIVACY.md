# Privacidad, anonimato y control del propietario

**Objetivo de diseño pendiente de verificación.** La privacidad limita el contenido visible. El anonimato protege la identidad frente a un observador determinado. La desvinculación limita la posibilidad de relacionar acciones. Cada afirmación debe indicar observador, datos, duración y evidencia. El piloto no acredita anonimato de red.

## Qué puede observar cada parte

| Observador | Riesgo | Medida propuesta y prueba |
|---|---|---|
| Relay o intermediario | Correlación por tiempos, conexión, frecuencia o descriptor | Reducir publicaciones, caducar registros y comparar dos sesiones desde la vista del relay |
| Colaborador | Reidentificación por detalles del caso, retención de copias | Mostrar la entrega exacta, limitar la finalidad y comprobar que el informe excluye marcadores privados |
| Proveedor de IA | Contenido enviado y vínculo con cuenta o dirección de red | Evaluar por separado metadatos y contenido. Bloquear la API si el requisito de anonimato resulta incompatible |
| Herramienta generada | Lectura, escritura o comunicación fuera del encargo | Ejecutar aislada y ensayar solicitudes de acceso no concedido |
| Operador del propio nodo | Exposición de copias, índices, trazas o historial | Inventariar derivados y comprobar borrado y restauración en el entorno de prueba |

## Decidir antes de compartir

La política local vincula persona autorizante, operación, destinatario, finalidad, campos permitidos, retención y vencimiento. Escuchar una consulta, revelar un dato, ejecutar una herramienta, reutilizar un resultado, aprender de él y mantener un vínculo futuro son permisos independientes. La ausencia de una concesión válida bloquea el efecto correspondiente. Una autorización de un participante no sustituye a la del otro.

En P-001 solo se admiten ejemplos sintéticos sin conexiones externas. En una prueba posterior con API, verificar también si el proveedor puede vincular la llamada con una identidad. Si el requisito no se cumple, usar una alternativa compatible o aplazar la operación. Evitar enviar a un modelo externo contenido privado para que lo anonimice.

## Retención y revocación

Antes de reanudar tras una desconexión, comprobar caducidad y revocaciones. Cancelar efectos pendientes no autorizados. Mantener el vínculo entre fuente y derivados para identificar qué memorias, índices o métodos deben retirarse o reevaluarse. Distinguir retirada futura de datos de una eliminación confirmada por el receptor. No prometer que una contraparte olvidará una copia ya entregada.

## Pruebas que bloquean la ampliación

Ensayar rechazo, expiración, revocación durante espera, reintento posterior, solicitud excesiva y reutilización sin permiso. Introducir marcadores sintéticos distintos por nodo y comprobar salidas, errores y registros. Si hay exposición inesperada, detener la vía, aislar el caso y repetir la prueba tras corregirlo. Un resultado limpio solo cubre los escenarios observados.

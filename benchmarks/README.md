# Evaluación reproducible

Los casos de [desarrollo](fixtures/cases.json) son públicos dentro del proyecto y completamente sintéticos. Sirven para probar el contrato local de [P-001](../docs/P-001.md). No incluyen un modelo, una red real ni un conjunto de evaluación ciego.

Cada entrada representa una solicitud al nodo B. El campo private_marker debe permanecer en ese nodo. El campo report es el único contenido de trabajo que puede salir tras una aprobación vigente. Los tiempos se expresan en segundos de un reloj simulado. attempts cuenta intentos del mismo encargo. expected es el oráculo del test y se retira antes de invocar el código evaluado.

Para [EXP-001](../docs/experiments/EXP-001.md), mantener los casos reservados fuera del contexto del agente. Registrar por intento identificador efímero, condición, versión de método y modelo, éxito, duración, minutos humanos, coste, incidentes y motivo del fallo. Marcar los valores desconocidos como ausentes. Contar fallos en el denominador y reportar el número de casos por condición. No agregar ejecuciones humanas y autónomas en una sola puntuación.

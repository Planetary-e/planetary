# Cómo sabremos si aprende la red

**Pregunta principal** · Con el mismo modelo y recursos comparables, ¿resuelve mejor la red un reto nuevo gracias a lo que sus integrantes y sus relaciones aprendieron en retos anteriores?

## Dos familias de pruebas

**Pruebas existentes.** Seleccionar tareas de programación y razonamiento con evaluación reproducible. Respetar las reglas de cada prueba. Publicar por separado los resultados con ayuda humana y las ejecuciones autónomas.

**Retos de campo.** Empezar por una decisión de lanzamiento respaldada por pruebas. Ampliar después a objetivos de varias semanas que exijan conocimiento situado y acciones humanas. Fijar antes de empezar el resultado esperado, quién lo verifica y qué recursos están disponibles.

## Comparaciones mínimas

| Comparación | Qué permite estimar |
|---|---|
| Modelo de frontera frente a agente personal con el mismo modelo | Valor de la memoria, los métodos y las herramientas del nodo. |
| Agente personal frente a varios agentes autónomos | Valor de acceder a capacidades complementarias. |
| Equipo humano, equipo con IA y coordinación manual, equipo con Planetary | Aportación de la IA y valor adicional de coordinarse mediante Planetary. |
| Misma red con memoria individual y relaciones activadas o desactivadas por separado | Qué mejora procede de cada nodo, de los vínculos previos o de su combinación. |

## Método y decisión

Reservar casos inéditos, alternar qué equipo empieza y mantener versiones y presupuestos comparables. Evaluar a ciegas cuando sea posible. Registrar también intentos fallidos y separar la experiencia que adquieren las personas de la que conservan sus agentes.

**Indicador principal** · Proporción de retos nuevos que cumplen los criterios predefinidos dentro del presupuesto. Acompañarla de horas humanas, tiempo total, coste de inferencia, errores, diversidad de colaboradores y divulgaciones no autorizadas.

**Regla de avance propuesta** · Fijar el umbral de mejora antes de la prueba reservada, usando el primer ciclo para estimar la variabilidad. Ampliar si la mejora se reproduce o si se mantiene la calidad con menos esfuerzo. Una divulgación no autorizada suspende la vía afectada hasta corregirla y repetir la prueba.

## Hipótesis que podemos refutar

1. Una corrección modifica el método y mejora el desempeño en casos distintos. Si solo se repite el ejemplo original, investigar memorización.
2. Una relación previa reduce el coste de coordinación manteniendo la calidad. Si desaparece la mejora al igualar los minutos de intervención humana, revisar la atribución.
3. Retos más frecuentes y ambiciosos pueden acelerar la adquisición de capacidades. Comparar grupos con igual tiempo total y medir dificultad inicial, diversidad y abandonos. Una correlación con frecuencia por sí sola no prueba causalidad.
4. Un equipo puede conseguir resultados que ninguno de sus integrantes alcanzó individualmente. Comparar también con la mejor combinación simple de respuestas independientes antes de atribuir la mejora a la interacción.

Comenzar por [EXP-001](docs/experiments/EXP-001.md). La investigación de inferencia distribuida puede avanzar de forma independiente.

# Hoja de ruta de producto

**Horizonte propuesto de 18 meses desde el inicio.** Las ventanas se solapan y expresan prioridades de trabajo. El alcance se revisará tras el primer ciclo, cuando conozcamos la dedicación disponible y los resultados de campo.

| Línea y ventana | Entrega para el usuario | Evidencia para avanzar |
|---|---|---|
| Resonance en campo · M1–3 | Dos personas pueden encontrarse, autorizar o denegar una petición y recuperar una entrega tras una desconexión. | Repetir en redes y dispositivos distintos. Documentar fallos, duplicados, demoras y límites de recuperación. |
| Nodo personal · M1–4 | El usuario aporta documentos, corrige al agente y revisa cómo cambia su método. | La corrección funciona en un caso nuevo, se puede revertir y mantiene los permisos originales. |
| Colaboración · M2–6 | Dos nodos completan el reto piloto con intervención humana explícita y evidencia verificable. | Comparar el resultado con el trabajo individual y con la coordinación manual. Probar rechazo, cancelación y ausencia del colaborador. |
| Relaciones y aprendizaje · M4–9 | El agente recupera una colaboración útil e incorpora nuevos expertos cuando falta conocimiento. | Medir la contribución de la memoria individual y de la relación por separado en tareas inéditas. |
| Inferencia abierta · M1–12 | API inicial, alternativa local y prueba en recursos remotos autorizados. | Cambiar de modelo sin perder historial ni permisos. Medir calidad, coste, latencia y exposición por modalidad. |
| Red ampliada · M9–18 | Equipos independientes plantean retos, forman grupos y verifican entregas sin ayuda continua del equipo fundador. | Repetir la ventaja en un segundo dominio y comprobar qué ocurre cuando se retira un experto. |

## Dependencias que condicionan el calendario

El nodo personal puede avanzar con datos sintéticos mientras se valida Resonance. La colaboración entre personas externas depende de haber probado permisos, interrupciones y recuperación. La investigación sobre repartir un modelo entre máquinas puede continuar en paralelo sin condicionar el piloto.

> Si el método más sencillo logra resultados equivalentes con menor coste y exposición, lo adoptaremos y revisaremos qué aporta Planetary en ese tipo de tarea.

## Secuencia inicial propuesta

| Trabajo | Dependencia | Criterio de cierre |
|---|---|---|
| [P-001](docs/P-001.md) · Contrato local | Ninguna | Rechazo, consentimiento, entrega y reintento reproducibles |
| P-002 · Transporte | En paralelo a P-001 | Ejecutar la [prueba de viabilidad](docs/resonance-integration.md) y registrar API real o brecha |
| P-003 · Adaptación del método | P-001 | Aceptar una corrección, probarla en un caso distinto y restaurar el método anterior |
| P-004 · Inferencia | Política local comprobada | Cambiar de proveedor simulado a vía autorizada sin ampliar permisos |
| P-005 · Piloto entre personas | P-002 a P-004 | Registrar resultados del [experimento](docs/experiments/EXP-001.md), incluyendo fallos |

Ver el [primer ciclo](docs/first-cycle.md). La estimación deberá actualizarse tras comprobar el transporte y conocer la disponibilidad del equipo.

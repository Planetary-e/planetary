# Instrucciones de trabajo para Codex

## Antes de cambiar el proyecto

1. Lee [misión](MISSION.md), [principios](PRINCIPLES.md), [arquitectura](ARCHITECTURE.md), [privacidad](PRIVACY.md) y [decisiones](docs/decisions/README.md). Identifica la tarea solicitada y revisa el estado de Git. Respeta cambios ajenos.
2. Si el encargo es empezar el desarrollo sin otra prioridad, consulta [N-000](ROADMAP.md) y la [decisión 005](docs/decisions/005-network-first.md). Prioriza la experiencia de ambas personas. P-001 es una prueba técnica opcional. Para otros encargos, sigue el objetivo explícito.
3. Ejecuta `python3 scripts/check.py` desde la raíz y registra los fallos preexistentes. Para esta comprobación basta Python 3.10+ y la biblioteca estándar. La elección del lenguaje de producción sigue abierta.

## Criterios de diseño

- La protagonista es la persona, con o sin agente. En los flujos de colaboración, prueba también el caso de quien responde desde su canal sin cuenta de Planetary. Explica qué capacidad humana aporta cada participante, qué delega y qué conserva al terminar. Mantén separadas corrección humana, inferencia del modelo y observación verificable.
- El agente puede cambiar sus métodos. Guarda la versión anterior, la evidencia y el ámbito. Ningún cambio del harness amplía por sí mismo permisos o acceso a datos.
- Mantén el estado duradero fuera del proveedor de IA. Evita acoplar la lógica de colaboración al SDK de un modelo o a estructuras internas de Resonance.
- Usa el [contrato propuesto](docs/resonance-integration.md) para aislar el transporte. No copies el código ni abras el almacén de otro nodo. Si falta una primitiva, describe el caso reproducible y la brecha.
- Usa datos sintéticos en tests, ejemplos y trazas. No subas conversaciones, documentos personales, claves, archivos de entorno ni volcados de ejecución. Para tareas locales no contactes proveedores o relays reales. Ante duda sobre un permiso, bloquea la operación afectada y explica qué falta.
- Distingue propuesta, implementación, prueba local y resultado de campo. Un ejemplo determinista valida comportamiento de software. No demuestra inteligencia colectiva ni anonimato.

## Entrega

El repositorio es público y usa la [licencia MIT](LICENSE). Revisa la [guía de contribución](CONTRIBUTING.md) y comprueba el contenido completo del cambio antes de publicarlo.

Actualiza el documento correspondiente cuando cambie el comportamiento. Registra decisiones transversales en [decisiones](docs/decisions/README.md) y resultados empíricos en [experimentos](docs/experiments/README.md). Escribe documentación en español y mantén nombres de interfaces consistentes.

Ejecuta `python3 scripts/check.py`, las pruebas específicas y `git diff --check`. Revisa archivos nuevos con `git status --short`. Resume cambios, comandos, resultados, límites y siguiente incertidumbre. No marques un hito como cumplido basándote únicamente en la documentación.

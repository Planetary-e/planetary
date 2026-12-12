# Contribuir a Planetary

Puedes abrir una incidencia o una propuesta de cambio en español o inglés. Para empezar, revisa los [principios](PRINCIPLES.md), el [plan](ROADMAP.md) y las [reglas de privacidad](PRIVACY.md). Las tareas de transporte propias de Resonance se mantienen en [su repositorio](https://github.com/Planetary-e/resonance).

## Primera contribución

1. Crea una rama a partir de main en tu copia. Ejecuta `python3 scripts/check.py` desde la raíz con Python 3.10 o posterior. No hace falta una clave de API para esta comprobación.
2. Elige un cambio concreto. Puedes implementar [P-001](docs/P-001.md), proponer otro caso sintético o revisar el [diseño del experimento](docs/experiments/EXP-001.md).
3. Añade pruebas o evidencia reproducible. Separa resultados observados, simulaciones e hipótesis. Si cambias una decisión de arquitectura, explica las alternativas y consecuencias.
4. Repite la comprobación, ejecuta las pruebas aplicables y revisa `git diff --check`. En la propuesta incluye objetivo, pasos para reproducir, resultado esperado y limitaciones.

## Antes de publicar

Revisa también el historial de los commits que envías. Excluye secretos, identidades, conversaciones, registros reales y documentos privados. Si observas una posible filtración, evita publicar detalles sensibles en una incidencia. Usa el canal privado de avisos de seguridad de GitHub si está habilitado o contacta en privado con los responsables del proyecto.

Comparte únicamente material que tengas derecho a aportar bajo la [licencia MIT](LICENSE). Identifica el origen y las condiciones de componentes de terceros.

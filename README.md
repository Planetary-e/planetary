# Planetary

Planetary es una red abierta para que cualquier persona pueda encontrar a quienes necesita para hacer realidad una idea, aunque no los conozca ni sepa configurar un agente. Cada persona conserva el control sobre su conocimiento, su participación y las capacidades que delega. La hipótesis es que la inteligencia colectiva puede crecer a medida que evolucionan los nodos y sus relaciones, incluso si se mantiene fijo el modelo de IA.

La [participación universal](MISSION.md#participación-universal) implica que alguien pueda completar una colaboración desde WhatsApp o el correo electrónico sin abrir una cuenta en Planetary ni usar IA. Ambas vías son [prioridades de producto](ROADMAP.md#participación-universal).

**Estado · fundación de producto, 13 de diciembre de 2026.** Contiene decisiones de alcance, propuestas de arquitectura y material para el primer experimento. Aún no incluye un agente ejecutable ni una integración operativa. El proyecto se desarrolla en abierto bajo la [licencia MIT](LICENSE).

## Empezar con Codex

Lee [AGENTS.md](AGENTS.md) y ejecuta desde la raíz `python3 scripts/check.py` con Python 3.10 o superior. La comprobación verifica documentación y ejemplos sintéticos sin instalar paquetes ni acceder a la red.

Primera instrucción sugerida para una sesión nueva:

> Revisa [N-000](ROADMAP.md) y la [decisión 005](docs/decisions/005-network-first.md). Identifica la evidencia que falta para comprobar el valor de la red para ambas personas. Prepara la siguiente prueba sin presuponer un agente propio.

## Mapa del proyecto

| Pregunta | Documento |
|---|---|
| ¿Qué intentamos conseguir? | [Misión](MISSION.md) y [seis principios](PRINCIPLES.md) |
| ¿Qué experimenta una persona? | [Recorrido de usuario](MISSION.md) y [etapas](ROADMAP.md) |
| ¿Qué priorizamos? | [Hoja de ruta](ROADMAP.md) |
| ¿Qué pertenece a cada sistema? | [Arquitectura](ARCHITECTURE.md) e [integración con Resonance](docs/resonance-integration.md) |
| ¿Quién puede acceder a qué? | [Privacidad y anonimato](PRIVACY.md) |
| ¿Cómo sabremos si funciona? | [Investigación](RESEARCH.md), [experimentos](docs/experiments/README.md) y [benchmarks](benchmarks/README.md) |
| ¿Qué está decidido y qué queda abierto? | [Decisiones](docs/decisions/README.md) |

[Resonance](https://github.com/Planetary-e/resonance) es un proyecto independiente. Sus avances de protocolo y validación de campo continúan en su repositorio. La misión y los principios de Planetary guían el producto. El ejemplo de software, el calendario, las tecnologías y los umbrales experimentales son propuestas revisables.

## Participar

Planetary es un proyecto de código abierto. Puedes contribuir con código, experimentos reproducibles, revisión de la arquitectura o ejemplos sintéticos. Consulta la [guía de contribución](CONTRIBUTING.md) y la [decisión sobre desarrollo abierto](docs/decisions/004-open-source.md). Los datos y las relaciones de cada participante permanecen bajo su control.

**English** · Planetary is an open-source network of people and personal AI agents learning through collaboration. This repository contains the design, research plan and first test fixtures. Start with [N-000](ROADMAP.md), exploring how people can find collaborators and achieve a shared outcome without technical setup. Contributions in English and Spanish are welcome.

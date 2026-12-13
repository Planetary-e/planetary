# Seis principios de diseño

Estos principios recogen la visión de Planetary. Las decisiones de implementación que siguen son propuestas revisables. Cada principio debe poder reconocerse en algo que el usuario experimenta.

## 01 · El agente evoluciona con su propietario

Aprende de conversaciones, documentos propios, correcciones, acciones y colaboraciones. Construye y modifica su propio *harness*, el conjunto de herramientas, instrucciones y procesos que emplea para alcanzar objetivos. El propietario puede inspeccionar, probar y revertir cambios. El agente no puede concederse permisos nuevos.

## 02 · El conocimiento adopta múltiples formas

Un recuerdo puede vivir en memoria semántica, una relación en un grafo y un método en un programa ejecutable. El nodo elige la representación útil para cada caso. Conserva el origen, los permisos, la vigencia y la evidencia que respalda lo aprendido.

## 03 · Se busca a la persona detrás del agente

La idea de *Mixture of Experts* inspira la elección de colaboradores. Cada persona puede colaborar directamente o delegar parte del trabajo en su agente, según el principio de [participación universal](MISSION.md#participación-universal). Puede aportar criterio, acceso, experiencia o una acción en el mundo. La red debe reconocer cuándo basta una capacidad delegada y cuándo necesita la intervención de la persona.

## 04 · Las relaciones también aprenden

Cada nodo puede recordar en qué circunstancias una colaboración dio resultado, cómo repartir el trabajo y cuándo volver a consultar. Dos personas pueden valorar de forma distinta la misma experiencia. Conviene conservar ambas perspectivas y seguir explorando colaboradores nuevos.

## 05 · La inteligencia se demuestra con resultados

Usaremos pruebas comparables con modelos de frontera y retos más complejos que admitan intervención humana, experimentación y trabajo prolongado. En ambos casos se registrarán recursos, grado de autonomía y calidad del resultado.

## 06 · Cada nodo elige su tecnología

Empezaremos con modelos de frontera vía API para tareas compatibles con las reglas de privacidad y anonimato. Incorporaremos modelos locales y computación distribuida de forma progresiva. La memoria, las relaciones y los métodos deben poder sobrevivir a un cambio de modelo.

# Arquitectura y privacidad

**Planetary** organiza objetivos, decisiones y aprendizaje en cada nodo. **Resonance** proporciona mecanismos de descubrimiento y comunicación. **La inferencia** es un recurso que cada nodo selecciona para una operación concreta.

## Qué existe y qué falta construir

| Componente | Base y responsabilidad |
|---|---|
| Resonance | El escritorio documenta registros firmados con caducidad, conservación local del original, petición cifrada, autorización y acuse de recibo. Falta validar el comportamiento en campo, incluidos los avisos perdidos durante cortes. |
| Nodo personal | Construir memoria con procedencia, herramientas versionadas, permisos y un historial que permita explicar y revertir cambios. |
| Colaboración | Definir cómo ofrecer una capacidad, negociar alcance, delegar, pedir intervención humana, entregar evidencia y cerrar o cancelar un encargo. |
| Relaciones | Permitir que ambas partes acuerden continuidad. Cada una conserva su experiencia local y puede poner fin al contacto. |
| Inferencia | Seleccionar entre API, modelo local u otros nodos según sensibilidad, coste, calidad y disponibilidad. Registrar qué vía se utilizó. |

## Reglas para la primera versión

- **Antes de publicar**, mostrar qué información se expone y a quién. Evitar identificadores globales que unan actividades independientes. La continuidad de una relación debe ser voluntaria.
- **Antes de invocar una API**, comprobar localmente el contenido y los metadatos permitidos. Usar datos públicos o sintéticos en la primera prueba. Si ninguna vía cumple las condiciones, detener la operación y explicar el motivo.
- **Antes de ejecutar software generado**, aislarlo, limitar sus permisos y probarlo con ejemplos conocidos. Solicitar aprobación para ampliar accesos o realizar acciones externas.
- **Al cerrar**, separar lo que puede guardarse, reutilizarse o compartirse. Revocar acceso futuro y explicar qué copias ya entregadas quedan fuera del control del emisor.

**Límite de la garantía** · Un canal cifrado protege el tránsito. El destinatario puede ver lo que recibe y un proveedor puede observar datos de cuenta o conexión. Habrá que evaluar por separado qué puede inferir cada participante antes de afirmar que existe anonimato.

## Límites propuestos para el nodo

| Parte | Estado que controla | Decisión que toma |
|---|---|---|
| Objetivos | Encargo, criterio de éxito, recursos, caducidad | Resolver localmente, consultar o pedir intervención humana |
| Conocimiento | Evidencia, memoria, grafos, artefactos y procedimientos versionados | Qué recuperar, con qué procedencia y en qué contexto |
| Harness | Métodos, herramientas y pruebas de regresión | Proponer, probar y revertir una estrategia |
| Política local | Concesiones explícitas por finalidad y destinatario | Permitir, bloquear o consultar al propietario antes de cada efecto |
| Relaciones | Historial local por vínculo autorizado | Volver a consultar, explorar o cerrar el vínculo |
| Adaptadores | Traducción a operaciones del proveedor o transporte | Declarar límites de la vía y reportar errores |

Son responsabilidades lógicas. El piloto puede implementarlas dentro de un único proceso con dos almacenes aislados. Esa simulación no acredita aislamiento entre dispositivos.

## Ciclo de una colaboración

1. El nodo solicitante define resultado, presupuesto y evidencia exigida. Intenta primero una solución local para obtener una referencia.
2. Si falta una contribución, elige entre una relación previa consentida y un nuevo descubrimiento. Describe la aportación humana necesaria en términos mínimos.
3. Cada parte decide qué revela y qué acciones autoriza. Un acuerdo delimita finalidad, artefactos, plazos y tratamiento posterior. Una denegación deja disponibles alternativas locales.
4. El ejecutor comprueba permisos vigentes antes de cada efecto. Un reintento conserva el identificador local del encargo. Si se desconoce el resultado de una acción, reconcilia el estado antes de repetirla.
5. El solicitante compara la entrega con los criterios pactados. Una entrega recibida puede ser rechazada por insuficiente. Registrar el motivo permite corregir el método.
6. Cada nodo decide por separado qué experiencia puede conservar. Versiona la propuesta, compárala con el método anterior y ofrece reversión. Un cambio de modelo exige volver a comprobar la capacidad.

## Intercambio de modelos

El contrato interno de inferencia recibe una tarea autorizada, entradas mínimas, límites de recursos y requisitos de privacidad. Devuelve resultado, versión del proveedor, coste observado y errores, si se conocen. Los adaptadores declaran capacidades compatibles. Una caída del modelo local no autoriza el envío automático a una API. Al migrar, reconstruir índices derivados cuando cambie la representación y conservar los originales permitidos.

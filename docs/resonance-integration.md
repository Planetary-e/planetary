# Integración de Planetary con Resonance

Referencia de lectura · [revisión 8e38db6](https://github.com/Planetary-e/resonance/tree/8e38db6007361dcbb5224b7464337174ec36b72e) de development. Consultar el [README](https://github.com/Planetary-e/resonance/blob/8e38db6007361dcbb5224b7464337174ec36b72e/README.md) y la [evidencia de escritorio](https://github.com/Planetary-e/resonance/blob/8e38db6007361dcbb5224b7464337174ec36b72e/docs/evals/v04-client-held-application-integration-2026-12-03.md). Es una referencia documental, pendiente de pruebas desde Planetary.

## Contrato de aplicación propuesto

Los nombres siguientes pertenecen al futuro adaptador de Planetary. No se presupone que existan funciones con esos nombres en Resonance.

| Operación lógica | Base documentada | Qué verificar |
|---|---|---|
| publishCapability | Publicación firmada con caducidad y original en el dispositivo | Si el formato permite anunciar una aportación sin identificar al titular |
| discoverCollaborators | Búsqueda y ordenación local en escritorio | Compatibilidad semántica entre necesidad y capacidad, falsos positivos, información visible |
| requestDisclosure / decideDisclosure | Solicitud, concesión o rechazo de acceso al original | Separar la lectura de la oferta del permiso para realizar trabajo |
| exchangeTask / receiveResult | Canal privado y acuse asociado al flujo de contenido | Si admite mensajes arbitrarios de aplicación, correlación, límites y reanudación. Es una incógnita |
| withdrawCapability / closeRelation | Retirada de publicación y gestión de canales | Distinguir retirada, fin del vínculo y cancelación de un encargo |

## Prueba de viabilidad antes de elegir SDK o proceso local

1. Reproducir la revisión indicada o documentar el cambio. Identificar los puntos de entrada públicos del escritorio. Evaluar por separado la CLI, que conserva su flujo de protocolo v2.
2. En dos perfiles de prueba aislados publicar una oferta sintética, encontrarla, denegar la primera petición y conceder otra. Registrar solo eventos y tamaños permitidos.
3. Probar ida y vuelta de un encargo sintético tras consentimiento, con identificador limitado al vínculo, vencimiento, operación y artefacto autorizado. Simular corte antes del acuse y reinicio. Verificar una sola ejecución o reconciliación explícita de estado incierto.
4. Si el canal solo permite entregar el original, documentar la brecha como requisito de transporte. Mantener el simulador mientras se resuelve. No introducir el contenido privado del encargo en el índice de descubrimiento.

Separar los estados de transporte, aceptación del encargo, ejecución y verificación. Ante rechazo o expiración no continuar. Si el resultado es incierto, consultar antes de repetir. La recuperación de notificaciones sigue bajo evaluación. Las pruebas locales no sustituyen al trabajo de campo.

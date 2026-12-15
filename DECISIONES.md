# Registro de decisiones — QA-20261119-fmsm

Inicio: 17:00 · Fin de la Parte 1: 17:35 · Fin: 18:25

| Hito | Hora reportada |
|---|---:|
| Inicio de la prueba | 17:00 |
| Fin de la Parte 1 | 17:35 |
| Fin de la Parte 2 | 18:00 |
| Fin de la Parte 3 / fin de la prueba | 18:25 |

Las horas se registran tal como fueron suministradas; no se indicó zona horaria.

## Supuestos

| # | Supuesto | Por qué lo asumí | Qué cambiaría si es falso |
|---|---|---|---|
| S-01 | El sistema restaura los usuarios y sus datos semilla al reiniciar el contenedor. | El enunciado indica que los datos vuelven a ese estado cada vez que arranca el sistema. Se usó `docker restart banco-altamira` para restablecer las precondiciones. | Se requeriría el mecanismo de preparación/restauración soportado por el equipo del sistema; no se modificaría la base de datos directamente. |
| S-02 | El GMF fraccionario de CP-05 supera el saldo tanto si se redondea al peso inferior como al superior. | Para $5.000.001, el GMF matemático es $20.000,004 y el saldo solo alcanza para un débito máximo de $5.020.000. | Se acordaría una política formal de redondeo, sin cambiar el oráculo de fondos insuficientes para este caso. |
| S-03 | La clave semilla debe suministrarse al proceso de pruebas desde el entorno y no almacenarse en archivos versionados. | El enunciado prohíbe credenciales embebidas en el código. | Se usaría el gestor de secretos aprobado por el equipo, conservando el mismo contrato de variables de entorno. |
| S-04 | El alias de destino identifica de forma suficiente la opción para estos casos; el test debe obtener la opción desde la interfaz, no asumir un `id` no documentado. | La interfaz muestra alias y número enmascarado; los IDs de destino pueden variar por cliente. | Si alias no fuera único, se seleccionaría con una clave visible adicional o con datos de API permitidos por el alcance. |

## Decisiones

### D-01 Priorización por riesgo y oráculo monetario
- **Tema:** pruebas | riesgo
- **Contexto:** la versión introduce GMF, cupo diario y retención; existe antecedente de débitos incorrectos con impacto financiero.
- **Alternativas consideradas:** probar primero la navegación y cobertura amplia de pantallas (más cobertura superficial, menos evidencia monetaria); o priorizar cálculo de débito, saldo, cupo y estados (menos flujos, mayor reducción del riesgo principal).
- **Decisión:** conservar el orden basado en riesgo del `PLAN-PRUEBAS.md` y automatizar CP-01, CP-05, CP-07 y CP-09 en la UI.
- **Por qué:** estos casos combinan límites, GMF, saldo, cupo y el umbral antifraude, las reglas de mayor impacto para esta versión.
- **Consecuencias y trade-offs:** se obtiene evidencia inmediata sobre reglas monetarias y antifraude, pero siguen pendientes reversión, permisos, sesión, historial y accesibilidad completa.
- **Dónde se ve:** `PLAN-PRUEBAS.md`, `tests/transferencias-ui.spec.ts`, `TRAZABILIDAD.md`.

### D-02 Playwright con TypeScript y Chromium
- **Tema:** stack | pruebas
- **Contexto:** se solicitó automatización UI con Playwright y TypeScript; el repo ya tenía Playwright instalado.
- **Alternativas consideradas:** Selenium/WebDriver (ecosistema amplio, más configuración para este proyecto); Playwright con JavaScript (menos tipos y validación estática); Playwright con TypeScript (tipado de modelos de escenarios y resultado, consistente con la petición).
- **Decisión:** usar Playwright Test y TypeScript, ejecutando Chromium como navegador requerido.
- **Por qué:** reutiliza la dependencia existente, da locators accesibles, aislamiento de contexto por test y espera de respuestas de forma integrada.
- **Consecuencias y trade-offs:** Chromium queda cubierto; Firefox, WebKit y compatibilidad cruzada no se evaluaron. No se añadió una dependencia de navegador adicional.
- **Dónde se ve:** `package.json`, `playwright.config.ts`, `tests/transferencias-ui.spec.ts`.

### D-03 POM con separación entre páginas e interacciones
- **Tema:** arquitectura | patrón
- **Contexto:** se pidió Page Object Model con clases de página e interacciones agrupadas en flujos.
- **Alternativas consideradas:** selectores y acciones directamente en cada test (rápido, duplicación y acoplamiento altos); un único objeto de página con toda la lógica (menos archivos, mezcla navegación y detalles de interacción); clases POM que delegan en clases de interacción (separa responsabilidades y permite reutilizar flujos).
- **Decisión:** `LoginPage` y `TransferPage` delegan sus flujos a `LoginInteractions` y `TransferInteractions`. Los tests invocan únicamente métodos de flujo/página, como `loguearseConCredenciales` y `crearTransferencia`.
- **Por qué:** mantiene las pruebas legibles y concentra locators, inputs, selects, confirmación y lectura de resultados en una capa específica.
- **Consecuencias y trade-offs:** hay más clases que en una prueba monolítica, a cambio de menor acoplamiento y un punto común para mantener locators.
- **Dónde se ve:** `pages/`, `interactions/`, `tests/transferencias-ui.spec.ts`.

### D-04 Locators semánticos y resultado observado
- **Tema:** diseño | pruebas | accesibilidad
- **Contexto:** el sistema se opera por UI y el requisito exige controles reconocibles y errores comunicados con texto.
- **Alternativas consideradas:** selectores CSS/XPath frágiles (dependen de estructura interna); roles, nombres y opciones visibles (más resistentes y cercanos al uso real); llamar directamente la API desde los tests UI (más rápido, pero deja de probar el recorrido de interfaz).
- **Decisión:** localizar controles con roles/nombres accesibles, completar el formulario y confirmar desde la UI; Playwright observa la respuesta POST generada por esa acción y contrasta HTTP, cuerpo, saldo y cupo visibles.
- **Por qué:** se ejercita el flujo solicitado sin sustituir el sistema bajo prueba ni crear una segunda implementación de sus reglas.
- **Consecuencias y trade-offs:** las aserciones pueden diagnosticar estado de API y UI en una sola ejecución; esto no constituye una auditoría WCAG completa ni reemplaza la suite API de Karate pendiente.
- **Dónde se ve:** `interactions/LoginInteractions.ts`, `interactions/TransferInteractions.ts`.

### D-05 Datos de prueba separados por pools
- **Tema:** datos | aislamiento | operación
- **Contexto:** los casos debitaban saldo y consumían cupo; las sesiones son únicas por usuario y el sistema no expone un reset por interfaz/API.
- **Alternativas consideradas:** reiniciar el sistema entre cada test (estado determinista, lento e incompatible con ejecuciones paralelas); compartir un usuario (rápido, pero dependiente del orden y con riesgo de doble sesión); asignar pools no solapados y seleccionar solo usuarios con saldo/cupo semilla (permite paralelismo y más de una corrida hasta agotar las semillas).
- **Decisión:** configurar pools de usuarios por variables de entorno; antes de cada mutación, comprobar por la UI saldo inicial y cupo completo, y usar el primer candidato limpio.
- **Por qué:** evita codificar credenciales y previene que una prueba reutilice datos ya consumidos por otra. Los pools están documentados en `README.md`.
- **Consecuencias y trade-offs:** hay capacidad finita; después de consumir los usuarios del pool se deben restaurar las semillas. La repetición de dos ejecuciones consecutivas es el diseño configurado, pero no se certificó con dos corridas completas en esta sesión. CP-05 puede dejar saldo negativo si la aplicación vuelve a aceptar la operación.
- **Dónde se ve:** `README.md`, `tests/transferencias-ui.spec.ts`.

### D-06 Tags por expectativa del escenario
- **Tema:** pruebas | mantenibilidad
- **Contexto:** se requieren filtros `@positive` y `@negative`.
- **Alternativas consideradas:** etiquetar por archivo (filtro grueso); etiquetar cada test por su resultado principal (filtrado directo); crear un test separado para cada paso de un flujo secuencial (mejor filtro, pero pierde el contexto del cupo exacto).
- **Decisión:** CP-01 y CP-09 llevan `@positive`; CP-05 `@negative`; CP-07 lleva ambos porque contiene aceptación del cupo exacto y rechazo del siguiente monto mínimo.
- **Por qué:** CP-07 es un solo escenario dependiente de sus propias transiciones, pero aporta evidencia positiva y negativa.
- **Consecuencias y trade-offs:** al filtrar tags, CP-07 aparece en ambos grupos; quien ejecute por tag debe esperar este comportamiento.
- **Dónde se ve:** títulos de `tests/transferencias-ui.spec.ts`; se comprobó su descubrimiento con Playwright.

### D-07 Hallazgos de producto separados de fallos de automatización
- **Tema:** calidad | defectos | dictamen
- **Contexto:** un caso que falla puede indicar incumplimiento del sistema o una precondición inválida; no deben mezclarse.
- **Alternativas consideradas:** reportar todo error de test como defecto del sistema (falsos positivos); omitir fallos y declarar pase parcial (oculta riesgo); verificar datos semilla, respuesta y efecto antes de clasificar (más trabajo, mejor evidencia).
- **Decisión:** registrar DEF-001 como crítico/P1 por saldo negativo en CP-05 y DEF-002 como alto/P1 por rechazo del límite máximo inclusivo en CP-07. El intento anterior de CP-07 con datos ya consumidos se trató como no concluyente y no como defecto adicional.
- **Por qué:** ambos hallazgos finales se reprodujeron con precondiciones verificadas y respuesta observable; CP-05 mostró HTTP 201 y saldo -$1; CP-07 mostró HTTP 400 para $20.000.000 con saldo $40.000.000 y cupo $30.000.000.
- **Consecuencias y trade-offs:** ambos defectos bloquean la recomendación de liberación. CP-07 no pudo continuar a verificar el cupo exacto y su exceso porque falla antes en el límite del monto.
- **Dónde se ve:** `DEFECTOS.md`, `TRAZABILIDAD.md`, `test-results/`.

### D-08 Alcance de navegadores y no funcionales
- **Tema:** rendimiento | pruebas | alcance
- **Contexto:** el encargo integral incluye Karate para API y rendimiento, escenarios Gherkin y requisitos de p95/error; además de la UI, el workspace contiene ahora el subproyecto `Api-Test/`.
- **Alternativas consideradas:** mantener API/performance como propuesta documental (sin artefactos ejecutables); crear una suite separada Karate/Gradle con escenarios Gherkin y simulación Gatling (aisla dependencias y permite comandos propios); integrarlo todo en el proyecto Node (menos comandos, mezcla stacks y dependencias).
- **Decisión:** conservar `Api-Test/` como suite independiente: contiene cuatro features Karate (CP-02, CP-04, CP-06 y CP-08), runner JUnit y una simulación Gatling de 20 usuarios durante 60 segundos. La suite UI Playwright permanece separada. No se afirma que la suite API/performance se haya ejecutado ni que sus umbrales se hayan cumplido en esta sesión.
- **Por qué:** Karate/Gatling requieren Java/Gradle y ciclo de vida distinto a Playwright; mantenerlos aislados permite una ejecución independiente. La evidencia disponible aquí se limita a lectura de sus fuentes y README; el dataset semilla documentado es de 15.000 registros, no 50.000.
- **Consecuencias y trade-offs:** hay artefactos para API/performance, pero su compilación, ejecución, resultados p95, throughput, errores y comportamiento con 50.000 registros siguen sin verificar. Karate ejecuta features Gherkin; no se añadió ni se verificó un runner Cucumber independiente.
- **Dónde se ve:** `Api-Test/README.md`, `Api-Test/build.gradle`, `Api-Test/src/test/resources/features/`, `Api-Test/src/test/java/co/altamira/qa/HistorySimulation.java`, `TRAZABILIDAD.md`.

### D-09 No modificar el sistema bajo prueba
- **Tema:** seguridad | operación
- **Contexto:** el enunciado restringe la interacción a la interfaz web y API y prohíbe modificar el sistema.
- **Alternativas consideradas:** corregir directamente la lógica observada (fuera de alcance y compromete independencia); limitarse a observar, reproducir y reportar (mantiene separación entre QA y desarrollo).
- **Decisión:** no editar el sistema bajo prueba; se usaron la interfaz y el reinicio del contenedor para recuperar las semillas, conforme al comportamiento descrito.
- **Por qué:** la función del dictamen independiente es informar evidencia reproducible, no alterar la versión evaluada.
- **Consecuencias y trade-offs:** los defectos permanecen abiertos hasta que el equipo de desarrollo los corrija y se ejecute regresión.
- **Dónde se ve:** `DEFECTOS.md` y `TRAZABILIDAD.md`; no hay cambios intencionales al código del sistema.

### D-10 Crear un commit local antes de publicar
- **Tema:** proceso | operación
- **Contexto:** a petición del usuario, los cambios deben subirse a `duvwork-prog/retoTecnicoDuvias`; el workspace inicialmente no tenía metadatos Git y el remoto no anunció ramas.
- **Alternativas consideradas:** copiar archivos directamente al remoto (no conserva una historia revisable); inicializar `main`, preparar un commit local y pedir aprobación antes del push (permite revisar contenido, autor e historial antes de publicar); no crear repositorio local (bloquea el envío solicitado).
- **Decisión:** inicializar Git en `main`, configurar el remoto `origin` solicitado y preparar un commit local para revisión. No ejecutar `git push` hasta recibir aprobación explícita.
- **Por qué:** se puede auditar exactamente qué se enviará y mantener intacta la oportunidad del usuario de rechazar o corregir el commit antes de publicarlo.
- **Consecuencias y trade-offs:** existe ya un repositorio local sin historia previa; la identidad Git configurada localmente se incorporará al commit, por lo que también debe revisarse antes del push. No se afirma que el remoto se haya actualizado.
- **Dónde se ve:** `.git/` local y remoto `origin`; estado actual pendiente de commit/push al momento de registrar esta decisión.

## Lo que dejé fuera y por qué

- Ejecución/validación de Karate y Gatling: el código está presente en `Api-Test/`, pero no se ejecutó en esta sesión; siguen pendientes el resultado de los cuatro casos API, el perfil de carga, p95, throughput y tasa de error.
- Cucumber independiente: no se añadió un runner separado; las features Gherkin existentes se ejecutan mediante Karate. La cobertura de escenarios Gherkin está en los artefactos, pero no se validó su ejecución aquí.
- CP-02 a CP-04, CP-06, CP-08 y CP-10 a CP-15: se diseñaron en el plan, pero no forman parte de la automatización UI ejecutada en este alcance.
- Pruebas de Firefox/WebKit, WCAG 2.2 AA completa, expiración y sesión única, concurrencia de cupo, cambio de día Colombia, bordes exactos de 24 horas y auditoría de seguridad avanzada.
- Repetición completa dos veces sin reiniciar: se configuraron pools para buscar clientes semilla limpios, pero no se verificó empíricamente una segunda suite completa y los datos de prueba son finitos.
- Corrección de los defectos y modificación del sistema: reservadas al equipo responsable del producto.
- Push a GitHub: no realizado; el commit local debe revisarse y aprobarse antes de publicarlo.

## Verificación realizada

- Playwright descubrió los cuatro escenarios en Chromium.
- En la corrida conjunta, CP-01 y CP-09 pasaron; CP-05 y CP-07 fallaron contra el comportamiento del sistema y quedaron documentados.
- CP-05 se reprodujo con saldo semilla de $5.020.000 y generó HTTP 201 con saldo final -$1.
- CP-07 se reprodujo con saldo semilla de $40.000.000 y cupo $30.000.000; la aplicación devolvió HTTP 400 al monto permitido de $20.000.000.
- Se inspeccionaron los artefactos bajo `Api-Test/` y su README; no se ejecutaron Gradle/Karate/Gatling, por lo que no se informan métricas ni resultado de sus pruebas.
- `get_errors` no reportó errores estáticos en configuración, páginas, interacciones ni tests.
- No hay resultados de ejecución para declarar cumplimiento de los requisitos API o de rendimiento.

## Si tuviera más tiempo

1. Solicitar o definir un mecanismo soportado para crear/restaurar fixtures por caso, de modo que la suite sea repetible sin reiniciar y sin consumir usuarios semilla.
2. Entregar DEF-001 y DEF-002 al equipo de desarrollo; repetir CP-05 y CP-07 tras la corrección, incluyendo la secuencia completa de cupo y la verificación de no mutación.
3. Ejecutar y validar las cuatro features API existentes con Karate; corregir cualquier fallo de prueba o producto y completar trazabilidad entre reglas, API y UI.
4. Ejecutar Gatling con 20 usuarios por 60 segundos; informar p95, solicitudes por segundo y porcentaje de error. Preparar o conseguir un entorno autorizado con 50.000 registros, ya que el seed empresarial descrito es de 15.000. Ejecutar también el requisito de creación si aplica.
5. Completar casos de autorización, reversión, estados, sesión, privacidad, concepto, redondeo y accesibilidad; actualizar la matriz y el dictamen con resultados reproducibles.
6. Revisar/aprobar el commit local, publicarlo solo con autorización, conservar commits descriptivos y volver a verificar la suite completa en un entorno limpio.

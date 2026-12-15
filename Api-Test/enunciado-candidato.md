# Prueba técnica — Analista / Ingeniero de Calidad de Software — QA-20261119-fmsm

## 1. Antes de empezar

- Tienes 120 minutos desde que abres este documento. Registra en DECISIONES.md la hora de inicio, la hora en que terminaste la Parte 1 y la hora de fin.
- Antes de abrir este documento debiste completar preparacion-previa.md. Si no lo hiciste, detente y avisa a quien te envió la prueba.
- Lee todo el enunciado antes de empezar. Las tres partes son obligatorias.
- Tiempo sugerido: Parte 1 30 min · Parte 2 25 min · Parte 3 20 min · DECISIONES.md 12 min.
- Si el tiempo no alcanza, trabaja en este orden: Parte 1, Parte 2, Parte 3. Entrega lo que tengas y explica en DECISIONES.md qué faltó y cómo lo resolverías.
- No se espera: modificar el sistema bajo prueba; pruebas de seguridad avanzadas; más casos automatizados de los indicados.
- Herramientas obligatorias: Playwright para la interfaz web; Karate para la API; Karate para el rendimiento; Cucumber para los escenarios.
- Si algo es ambiguo, no preguntes: decide, documenta el supuesto en DECISIONES.md y sigue.
- Se valora la solución más adecuada para el contexto descrito: rendimiento, seguridad, mantenibilidad y buenas prácticas. Que funcione no basta.

## 2. Contexto de negocio

Banco Altamira, un banco mediano colombiano, va a liberar la versión 1.4.0 del módulo de transferencias a terceros de su banca en línea. La versión incorpora el cobro del gravamen a los movimientos financieros (GMF) dentro de la transferencia, un cupo diario por cliente y un control antifraude que retiene las transferencias grandes hacia cuentas recién inscritas hasta que un supervisor las revise.

El año pasado una versión salió con un error en el cálculo de los débitos que obligó a reversar movimientos de cientos de clientes y a reportar el incidente a la Superintendencia Financiera. Desde entonces el comité de cambios exige un dictamen de calidad independiente y basado en riesgo antes de cada liberación.

La versión ya está en el ambiente de pruebas. Además de personas naturales, la usan empresas como Comercializadora Los Andes, que paga a proveedores a diario y consulta su historial varias veces por jornada.

## 3. Objetivo

Diseñar y ejecutar las pruebas de la versión 1.4.0 sobre el sistema bajo prueba: un plan basado en riesgo, la automatización de los casos más valiosos, el reporte de los defectos, la verificación de rendimiento y la trazabilidad de extremo a extremo, para emitir un dictamen sobre si la versión puede liberarse y con qué condiciones.

## 4. Datos iniciales y glosario

Estos son los únicos insumos de la prueba. No necesitas buscar información externa.

### 4.1 Datos de ejemplo

Usuarios semilla. Todos tienen la clave Prueba2026*. Los datos vuelven a este estado cada vez que el sistema arranca.

| Usuario | Rol | Descripción |
|---|---|---|
| cliente01 a cliente10 | CLIENTE | Personas naturales. Cada una tiene las cuentas y las cuentas inscritas de las tablas siguientes (nn = 01 a 10). |
| comercial01 | CLIENTE | Comercializadora Los Andes SAS. Cuenta corriente 45109900017, saldo $950.000.000, no exenta de GMF. 15.000 transferencias registradas en el último año hacia 5 proveedores inscritos hace 200 días. |
| supervisor01, supervisor02 | SUPERVISOR | Analistas de la mesa de revisión antifraude. |

Cuentas de cada persona natural:

| Cuenta | Tipo | Saldo inicial | Exenta de GMF |
|---|---|---|---|
| 4510nn00011 | AHORROS | $40.000.000 | Sí |
| 4510nn00029 | CORRIENTE | $5.020.000 | No |

Cuentas inscritas de cada persona natural (el id es el número del cliente × 10 + 1, 2 o 3; por ejemplo, cliente01: 11, 12, 13; cliente10: 101, 102, 103):

| id | Alias | Banco | Inscrita |
|---|---|---|---|
| nn1 | Arriendo | Banco Altamira | hace 40 días |
| nn2 | Proveedor | Banco Sabana | hace 15 días |
| nn3 | Nueva inscrita | Cooperativa Andina | 2 horas antes del arranque del sistema |

Historial: cada persona natural tiene 15 transferencias de días anteriores. cliente10 tiene además 3 transferencias RETENIDA de ayer, pendientes de decisión.

### 4.2 Contrato de API o sistema bajo prueba

El sistema bajo prueba está en la carpeta sistema-bajo-prueba/ del paquete. Se entrega como imagen de Docker: se carga con docker load -i banco-altamira-1.4.0.tar.gz, se levanta con docker compose up -d (o con el docker run equivalente de preparacion-previa.md) y queda en http://localhost:8095 (API en /api y documentación interactiva en /docs). ESPECIFICACION.md es la referencia completa; este es su resumen.

Pantallas: 1) inicio de sesión; 2) nueva transferencia, con cuenta origen, cuenta destino inscrita, monto, concepto, confirmación y cupo diario disponible; 3) historial paginado con filtro por estado, donde el supervisor aprueba o rechaza las transferencias retenidas.

Endpoints:

| # | Método y ruta | Rol |
|---|---|---|
| 1 | POST /api/auth/login | Público |
| 2 | GET /api/cuentas | CLIENTE |
| 3 | POST /api/transferencias | CLIENTE |
| 4 | GET /api/transferencias?pagina&tamano&estado&cuenta | CLIENTE, SUPERVISOR |
| 5 | PATCH /api/transferencias/{id}/decision | SUPERVISOR |

Reglas de negocio:

- RN-01. Monto entero en pesos, de $1.000 a $20.000.000, ambos incluidos.
- RN-02. La cuenta origen es del cliente autenticado y el destino está en sus cuentas inscritas.
- RN-03. Concepto de 3 a 60 caracteres.
- RN-04. Se cobra GMF sobre el monto, salvo en la cuenta exenta.
- RN-05. La transferencia se rechaza si el saldo de la cuenta origen no cubre el valor a debitar. El saldo nunca queda negativo.
- RN-06. Cupo diario por cliente de $30.000.000: suma de los montos transferidos en el día, hora de Colombia.
- RN-07. Una transferencia de $10.000.000 o más hacia una cuenta inscrita hace menos de 24 horas queda RETENIDA; las demás válidas quedan APROBADA.
- RN-08. El valor a debitar se descuenta al crear la transferencia. Si el supervisor rechaza una RETENIDA, se devuelve el valor debitado y el monto deja de contar en el cupo.
- RN-09. RETENIDA pasa a APROBADA o RECHAZADA; estas dos son finales. Solo decide un supervisor y el rechazo exige motivo de 10 a 200 caracteres.
- RN-10. Un cliente solo ve las transferencias de sus cuentas; la cuenta destino se muestra enmascarada.
- RN-11. Sesión única: un nuevo inicio de sesión del mismo usuario invalida el token anterior. La sesión expira tras 15 minutos de inactividad.
- RN-12. Errores con el código HTTP que corresponde y el cuerpo {"codigo", "mensaje"}, sin detalles internos.
- La interfaz cumple WCAG 2.2 AA: etiquetas visibles asociadas a cada campo y errores comunicados con texto.

### 4.3 Glosario del dominio

| Término | Definición |
|---|---|
| GMF (4 por mil) | Gravamen a los movimientos financieros: $4 por cada $1.000 debitados. En una transferencia se calcula sobre el monto y se debita de la misma cuenta origen. |
| Cuenta exenta | La única cuenta de cada cliente marcada como exenta de GMF. En esta versión no se controla el tope mensual de la exención. |
| Valor a debitar | Monto de la transferencia más el GMF que corresponda a la cuenta origen. |
| Cuenta inscrita | Cuenta destino que el cliente registró previamente; solo a ellas puede transferir. |
| Cupo diario | Máximo que un cliente puede transferir en un día calendario, sumando todas sus cuentas. |
| Transferencia retenida | Transferencia en revisión antifraude; ya debitada, pendiente de la decisión de un supervisor. |
| Supervisor | Analista de la mesa antifraude que aprueba o rechaza transferencias retenidas. |


## 5. Lo que debes resolver

### 5.1 Parte 1: Plan de pruebas basado en riesgo (30 min)

Levantar el sistema bajo prueba, analizar su especificación, construir la matriz de riesgo y diseñar 15 casos con técnicas de diseño de pruebas.

La matriz califica probabilidad e impacto de cada regla o flujo de 4.2 con una escala justificada. Los casos deben combinar al menos tres técnicas (particiones de equivalencia, valores límite, tabla de decisión, transición de estados) y cubrir monto, saldo, cupo diario, revisión antifraude, estados y permisos por rol. Cada caso indica técnica, regla que cubre, datos concretos (usuario, cuenta, destino y monto) y resultado esperado calculado, incluidos los valores de saldo cuando cambian. Marca los casos que automatizarás en la Parte 2 y por qué.

Entregables de esta parte: PLAN-PRUEBAS.md.

### 5.2 Parte 2: Automatización y datos de prueba (25 min)

Automatizar 4 casos de interfaz y 4 de API con las herramientas indicadas, con datos de prueba aislados y ejecución con un solo comando.

Elige los 8 casos entre los de tu plan según el riesgo. Puedes escribir los escenarios en Gherkin con Cucumber donde aporte. La suite completa se lanza con un solo comando, puede ejecutar pruebas en paralelo y debe dar el mismo resultado si se ejecuta dos veces seguidas sin reiniciar el sistema bajo prueba. Ninguna prueba puede depender del orden de ejecución ni de los datos que dejó otra. Una prueba que encuentra un defecto falla con un mensaje que lo explica. El README explica cómo se preparan y aíslan los datos.

Entregables de esta parte: suite automatizada, datos de prueba, README.md.

### 5.3 Parte 3: Defectos, rendimiento y trazabilidad (20 min)

Reportar de forma reproducible los defectos que encuentres, ejecutar el escenario de rendimiento indicado y construir la trazabilidad requisito → caso → resultado → defecto.

Cada defecto lleva pasos, datos, evidencia, resultado esperado según la regla, severidad, prioridad y causa probable. Ejecuta con Karate y Gatling el escenario de rendimiento de la consulta del historial frente al requisito de la sección 6: 20 usuarios concurrentes durante 60 segundos; reporta p95, rendimiento por segundo y tasa de error, y concluye si el requisito se cumple. TRAZABILIDAD.md relaciona regla, caso, resultado de la ejecución y defecto, y cierra con tu dictamen: si liberarías la versión 1.4.0 y con qué condiciones.

Entregables de esta parte: DEFECTOS.md, TRAZABILIDAD.md, escenario de rendimiento.


## 6. Requisitos no funcionales y restricciones

- Consulta del historial (endpoint 4): p95 ≤ 800 ms con 20 usuarios concurrentes, para clientes con hasta 50.000 transferencias registradas, y tasa de error menor al 1 %.
- Interactúa con el sistema solo por la interfaz web y la API.
- Las credenciales no van escritas en el código de las pruebas: parametrízalas.
- En las evidencias, enmascara los números de cuenta salvo cuando se necesiten para reproducir el defecto.
- Las pruebas de interfaz deben ejecutarse al menos en Chromium; indica en DECISIONES.md si cubriste otros navegadores.

## 7. Verificación y calidad

Tu entrega debe incluir pruebas automatizadas que se ejecuten con un solo comando documentado en el README, y al menos una verificación no funcional: el escenario de rendimiento de la Parte 3. Indica en DECISIONES.md qué probaste, qué no y por qué.

## 8. Registro de decisiones

DECISIONES.md es obligatorio y se evalúa tanto como la solución. Registra cada decisión que tomes, no solo las grandes: tecnología, arquitectura, patrones, diseño, datos, seguridad, rendimiento, pruebas y lo que decidiste no hacer. Para cada una explica qué alternativas consideraste y por qué elegiste la tuya en este contexto. En la sustentación tendrás que defender cada decisión registrada.

```markdown
# Registro de decisiones — QA-20261119-fmsm
Inicio: <hora> · Fin de la Parte 1: <hora> · Fin: <hora>

## Supuestos
| # | Supuesto | Por qué lo asumí | Qué cambiaría si es falso |
|---|---|---|---|

## Decisiones
### D-01 <Título corto>
- **Tema:** stack | arquitectura | patrón | diseño | datos | seguridad | rendimiento | pruebas | operación | proceso | otro
- **Contexto:** qué problema o restricción obliga a decidir.
- **Alternativas consideradas:** al menos dos, con pros y contras en este contexto.
- **Decisión:** qué elegí.
- **Por qué:** la razón determinante, con datos del enunciado si aplica.
- **Consecuencias y trade-offs:** qué gano, qué sacrifico, qué deuda acepto.
- **Dónde se ve:** archivo, componente, commit o artefacto.

(Una entrada por cada decisión: no solo las grandes. Incluye lo que decidiste no hacer.)

## Lo que dejé fuera y por qué

## Si tuviera más tiempo
```

## 9. Uso de IA

Puedes usar asistentes de IA durante la prueba. No necesitas entregar tus conversaciones con la IA.
Ten presente que la evaluación no termina con la entrega. En una sustentación de 30 minutos, sin asistencia de IA, tendrás que:
- explicar tu solución de memoria y recorrerla sin ayuda;
- defender cada decisión de DECISIONES.md y las alternativas que descartaste;
- adaptar tu solución en vivo a un cambio que se te planteará;
- responder por cualquier parte de lo que entregaste.

Lo que no puedas explicar o defender en la sustentación no cuenta como evidencia, aunque esté en la entrega. Usa la IA como apoyo, pero toma tú cada decisión y asegúrate de entender todo lo que entregas.

## 10. Criterio de completitud

Tu prueba está completa cuando se cumple todo lo siguiente:
- Parte 1: PLAN-PRUEBAS.md tiene la matriz de riesgo, explica qué se prueba primero y qué queda fuera, y contiene los 15 casos.
- Parte 2: Los 4 casos de interfaz y los 4 de API se ejecutan con un solo comando y son independientes entre sí.
- Parte 3: Cada defecto tiene pasos, evidencia, severidad y prioridad; el escenario de rendimiento se ejecuta y TRAZABILIDAD.md está completa.
- DECISIONES.md registra cada decisión con sus alternativas y las tres horas.

Una parte incompleta se evalúa por lo que muestra; lo que no alcanzaste a hacer se explorará en la sustentación.

## 11. Entrega

Entrega un repositorio Git con commits pequeños y descriptivos (la historia de commits se revisa) y un README con los comandos para instalar, ejecutar y probar.

Archivos obligatorios:
- `README.md`
- `DECISIONES.md`
- `PLAN-PRUEBAS.md`
- `DEFECTOS.md`
- `TRAZABILIDAD.md`

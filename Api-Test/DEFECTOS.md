# Defectos observados

## DEF-001 — Se acepta una transferencia que deja el saldo negativo

- **Caso / reglas:** CP-05; RN-04 y RN-05.
- **Severidad:** Crítica, por integridad financiera.
- **Prioridad:** P1, bloqueante de liberación.
- **Estado:** Abierto, reproducido en la UI de la versión 1.4.0.
- **Precondición:** cliente05 con saldo de $5.020.000 en la cuenta corriente no exenta de GMF; cupo diario disponible de $30.000.000.
- **Pasos:** iniciar sesión como cliente05; seleccionar origen `45100500029` y destino inscrito 51, Arriendo; ingresar monto $5.000.001 y concepto `Pago servicio`; revisar y confirmar.
- **Esperado:** HTTP 400; no se crea la transferencia; saldo continúa en $5.020.000 y el cupo disponible continúa en $30.000.000. El GMF matemático es $20.000,004; aun redondeando a peso, el débito excede el saldo.
- **Observado:** HTTP 201, estado APROBADA, GMF mostrado de $20.000 y saldo resultante de -$1. La cuenta origen quedó con saldo negativo.
- **Evidencia:** ejecución Playwright CP-05; mensaje visible: `Transferencia 15154 aprobada. GMF: $20.000. Saldo resultante: $-1.` El número de cuenta se incluye únicamente para reproducir el defecto.
- **Reproducibilidad:** confirmada con datos semilla restaurados; el test debe fallar hasta que el sistema rechace la operación sin mutar saldo ni cupo.
- **Causa probable:** validación de fondos compara el saldo contra el monto antes de sumar el GMF, o la validación del débito total no es atómica con el asiento.
- **Impacto en liberación:** no liberar 1.4.0 hasta corregir la validación del débito total, verificar ausencia de mutación y pasar CP-05 más regresión de RN-04/RN-05.

## DEF-002 — Se rechaza el monto máximo permitido

- **Caso / reglas:** CP-07; RN-01.
- **Severidad:** Alta, porque impide una transferencia válida de alto valor.
- **Prioridad:** P1.
- **Estado:** Abierto, reproducido en Chromium con cliente10 y estado semilla confirmado.
- **Precondición:** cuenta de ahorros exenta con saldo $40.000.000 y cupo diario disponible de $30.000.000.
- **Pasos:** iniciar sesión como cliente10; seleccionar origen `45101000011` y destino inscrito 101, Arriendo; ingresar monto $20.000.000 y concepto `Pago uno`; revisar y confirmar.
- **Esperado:** HTTP 201, transferencia APROBADA, GMF $0, saldo $20.000.000 y cupo disponible $10.000.000.
- **Observado:** HTTP 400 con mensaje `El monto debe estar entre $1.000 y $20.000.000.`; saldo permanece en $40.000.000 y cupo en $30.000.000.
- **Evidencia:** ejecución Playwright CP-07; precondición comprobada en la interfaz y respuesta de la solicitud confirmada por el test.
- **Reproducibilidad:** confirmada con datos semilla limpios; no se produce mutación.
- **Causa probable:** comparación exclusiva del límite superior (`monto < 20.000.000`) en lugar de inclusiva, o validación equivalente en la capa de negocio.
- **Impacto en liberación:** bloquear la liberación hasta aceptar el límite superior inclusivo y ejecutar CP-07 completo, incluida la prueba de cupo exacto y exceso.
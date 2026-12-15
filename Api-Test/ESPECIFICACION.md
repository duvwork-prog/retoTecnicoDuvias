# Especificación funcional — Transferencias a terceros (versión 1.4.0)

Banco Altamira · Banca en línea para personas y empresas. Este documento es la base de las pruebas.

## 1. Roles

| Rol | Qué puede hacer |
|---|---|
| CLIENTE | Consultar sus cuentas y cuentas inscritas, crear transferencias desde sus propias cuentas y consultar su propio historial. |
| SUPERVISOR | Consultar transferencias y decidir (aprobar o rechazar) las que están en revisión. No crea transferencias. |

## 2. Reglas de negocio

| Id | Regla |
|---|---|
| RN-01 | El monto de una transferencia es un valor entero en pesos colombianos, desde $1.000 hasta $20.000.000, ambos incluidos. |
| RN-02 | La cuenta origen debe pertenecer al cliente autenticado y la cuenta destino debe estar en su lista de cuentas inscritas. |
| RN-03 | El concepto es obligatorio, de 3 a 60 caracteres. |
| RN-04 | Gravamen a los movimientos financieros (GMF): sobre cada transferencia se cobra el 4 por mil del monto, que se debita de la cuenta origen junto con el monto. La cuenta marcada como exenta no paga GMF. El control del tope mensual de la exención está fuera del alcance de esta versión. |
| RN-05 | El valor a debitar de la cuenta origen es el monto más el GMF que corresponda. La transferencia se rechaza si el saldo de la cuenta origen no cubre el valor a debitar. El saldo nunca puede quedar negativo. |
| RN-06 | Cupo diario por cliente: $30.000.000. El cupo diario es la suma de los montos transferidos por el cliente en el día (hora de Colombia, UTC-5). Una transferencia que haga superar el cupo se rechaza. |
| RN-07 | Control antifraude: una transferencia de $10.000.000 o más hacia una cuenta inscrita hace menos de 24 horas queda en estado RETENIDA hasta que un supervisor la decida. Las demás transferencias válidas quedan APROBADA. |
| RN-08 | Al crear una transferencia APROBADA o RETENIDA se debita de inmediato el valor a debitar. Si un supervisor rechaza una RETENIDA, se devuelve a la cuenta origen el valor debitado (monto y GMF) y el monto deja de contar en el cupo diario. |
| RN-09 | Estados: RETENIDA → APROBADA o RETENIDA → RECHAZADA. APROBADA y RECHAZADA son estados finales: no admiten nuevas decisiones. Solo un supervisor decide, y el rechazo exige un motivo de 10 a 200 caracteres. |
| RN-10 | Un cliente solo puede ver las transferencias de sus propias cuentas. El número de la cuenta destino se muestra enmascarado (****1234). |
| RN-11 | Sesión única: cada usuario puede tener una sola sesión activa. Un nuevo inicio de sesión del mismo usuario invalida el token anterior. La sesión expira tras 15 minutos de inactividad. |
| RN-12 | Los errores de la API responden con el código HTTP correspondiente (400, 401, 403, 404, 409) y el cuerpo {"codigo": "...", "mensaje": "..."}. Nunca se exponen detalles internos. |
| RN-13 | La acreditación en la cuenta destino la realiza otro sistema y está fuera del alcance. |

## 3. API REST

Base: `http://localhost:8095/api`. Autenticación: cabecera `Authorization: Bearer <token>`.

| # | Método y ruta | Rol | Descripción |
|---|---|---|---|
| 1 | `POST /auth/login` | Público | Cuerpo `{"usuario","clave"}`. Responde `{"token","rol","nombre","expira_por_inactividad_segundos"}`. 401 si las credenciales no son válidas. |
| 2 | `GET /cuentas` | CLIENTE | Cuentas del cliente (`numero`, `tipo`, `saldo`, `exenta_gmf`), cuentas inscritas (`id`, `alias`, `banco`, `numero` enmascarado, `inscrita_en`) y `cupo_diario` (`limite`, `usado`, `disponible`). |
| 3 | `POST /transferencias` | CLIENTE | Cuerpo `{"cuenta_origen","destino_id","monto","concepto"}`. 201 con `{"id","estado","monto","gmf","saldo_resultante"}`. 400 con el código de la regla incumplida. |
| 4 | `GET /transferencias?pagina=1&tamano=20&estado=&cuenta=` | CLIENTE, SUPERVISOR | Historial paginado (tamano de 1 a 50), ordenado del más reciente al más antiguo. Filtros opcionales por estado y por cuenta origen. Responde `{"pagina","tamano","total","items"}`. |
| 5 | `PATCH /transferencias/{id}/decision` | SUPERVISOR | Cuerpo `{"decision": "APROBAR" | "RECHAZAR", "motivo"}`. 200 con el nuevo estado; 409 si la transferencia no está RETENIDA; 404 si no existe. |

## 4. Pantallas

| # | Ruta | Descripción |
|---|---|---|
| 1 | `/index.html` | Inicio de sesión. El cliente pasa a Nueva transferencia; el supervisor, a Transferencias retenidas. |
| 2 | `/transferir.html` | Nueva transferencia: cuenta origen, cuenta destino inscrita, monto y concepto; resumen de confirmación y resultado. Muestra el cupo diario disponible. |
| 3 | `/transferencias.html` | Historial paginado con filtro por estado. El supervisor ve las acciones Aprobar y Rechazar (con motivo) en las transferencias RETENIDA. |

La interfaz debe cumplir WCAG 2.2 AA: todo campo tiene etiqueta visible asociada y los errores se comunican con texto, no solo con color.

## 5. Requisitos no funcionales

- Consulta del historial (endpoint 4): p95 ≤ 800 ms con 20 usuarios concurrentes, para clientes con hasta 50.000 transferencias registradas; tasa de error < 1 %.
- Creación de transferencias (endpoint 3): p95 ≤ 1.000 ms con 10 usuarios concurrentes.

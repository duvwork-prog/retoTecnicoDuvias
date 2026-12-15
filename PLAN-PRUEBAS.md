# PLAN DE PRUEBAS BASADO EN RIESGO

**Proyecto:** Banco Altamira, transferencias a terceros v1.4.0  
**Enfoque:** ISTQB CTFL, pruebas basadas en riesgo, caja negra y trazabilidad.  
**Fuentes:** `enunciado-candidato.md` y `ESPECIFICACION.md`.  
**Estado:** Diseño documental. **No se afirma haber levantado el contenedor ni ejecutado casos.**

## 1. Objetivo, alcance y estrategia

Validar la integridad del dinero debitado, GMF, saldo, cupo diario, retención antifraude, reversión, autorizaciones y consulta del historial, antes de recomendar la liberación. Se prueban API y web mediante entradas/salidas observables, sin modificar el sistema. Prioridad: (1) dinero y autorizaciones; (2) antifraude y estados; (3) validaciones y experiencia; (4) rendimiento.

**Entorno:** `http://localhost:8095`, API `/api`, documentación `/docs`; imagen Docker suministrada en el paquete, si está disponible. Arranque previsto: `docker load -i banco-altamira-1.4.0.tar.gz` y `docker compose up -d`, seguido de verificación HTTP. No se dispone de evidencia de arranque en este entregable. **Herramientas previstas:** Karate (API y rendimiento), Playwright (Chromium), Cucumber (escenarios). Credenciales por variables de entorno, nunca embebidas en código.

**Oráculo:** GMF = monto × 0,004 para cuenta no exenta; débito = monto + GMF; para exenta, débito = monto. El cupo consume **monto**, no GMF. Los cálculos de estos casos producen pesos enteros. `saldo_final = saldo_inicial - débito` al crear, y `saldo_final = saldo_previo + débito_original` al rechazar una retenida. En errores no debe cambiar saldo ni cupo.

## 2. Escala y matriz de riesgo

**Probabilidad (P):** 1 improbable (flujo estable/simple); 2 posible (validación o integración acotada); 3 probable (condiciones combinadas o estado); 4 muy probable (lógica nueva, límites, concurrencia o antecedentes). **Impacto (I):** 1 menor (cosmético); 2 moderado (fricción operativa); 3 alto (interrupción, privacidad o incumplimiento funcional); 4 crítico (pérdida monetaria, fraude, acceso indebido o incumplimiento regulatorio). **R = P × I:** crítico 12–16; alto 8–11; medio 4–7; bajo 1–3. Son estimaciones de priorización, no mediciones de defectos.

| Regla / flujo | P | I | R | Nivel | Justificación |
|---|---:|---:|---:|---|---|
| RN-01 monto y límites | 3 | 3 | 9 | Alto | Límites inclusivos y tipos numéricos |
| RN-02 propiedad de origen/destino | 3 | 4 | 12 | Crítico | Riesgo de transferencia no autorizada |
| RN-03 concepto | 2 | 2 | 4 | Medio | Validación simple, afecta registro |
| RN-04 GMF/exención | 4 | 4 | 16 | Crítico | Cambio nuevo y antecedente de débitos incorrectos |
| RN-05 fondos y saldo no negativo | 4 | 4 | 16 | Crítico | Impacto financiero directo y borde saldo+GMF |
| RN-06 cupo diario por cliente | 4 | 4 | 16 | Crítico | Nueva agregación multicuenta y corte diario |
| RN-07 umbral y antigüedad antifraude | 4 | 4 | 16 | Crítico | Regla nueva con dos fronteras combinadas |
| RN-08 débito inmediato y devolución | 4 | 4 | 16 | Crítico | Doble asiento lógico y liberación del cupo |
| RN-09 transición y permisos de decisión | 3 | 4 | 12 | Crítico | Doble decisión, rechazo sin motivo y autorización |
| RN-10 aislamiento de historial/enmascaramiento | 3 | 4 | 12 | Crítico | Exposición de datos bancarios |
| RN-11 sesión única e inactividad | 3 | 3 | 9 | Alto | Tokens revocados y expiración |
| RN-12 HTTP y errores sanitizados | 2 | 3 | 6 | Medio | Contrato de errores y filtración técnica |
| RN-13 acreditación externa | 1 | 3 | 3 | Bajo | Fuera del alcance del sistema entregado |
| UI transferencia, historial y WCAG 2.2 AA | 2 | 3 | 6 | Medio | Errores de interacción y accesibilidad |
| API historial, paginación/filtros | 3 | 3 | 9 | Alto | Uso frecuente, cliente empresarial con 15.000 registros |
| RNF historial p95 y errores | 4 | 3 | 12 | Crítico | Exigencia de 20 concurrentes y hasta 50.000 registros |
| RNF creación p95 | 3 | 3 | 9 | Alto | Latencia afecta operación transaccional |

## 3. Datos, independencia y convenciones

Datos semilla: `cliente01` a `cliente10`; `comercial01`; `supervisor01` y `supervisor02`. Para `clienteNN`: cuenta de ahorros exenta `4510NN00011` (saldo inicial $40.000.000), corriente no exenta `4510NN00029` ($5.020.000); destinos `NN1` Arriendo (40 días), `NN2` Proveedor (15 días), `NN3` Nueva inscrita (2 horas). Ejemplo: cliente01 destinos 11, 12, 13. Para `comercial01`, corriente `45109900017`, $950.000.000, no exenta; el contrato no publica IDs de sus destinos, por lo que se descubren por `GET /api/cuentas`.

**Precondición obligatoria:** cada caso parte de datos semilla restaurados o de un fixture independiente equivalente. **No ejecutar en paralelo contra un mismo cliente sin aislamiento**. En la Parte 2, utilizar clientes distintos por caso, verificar saldo/cupo inicial por API, y restaurar mediante mecanismo soportado de preparación entre ejecuciones; como el enunciado solo garantiza restauración al **arrancar**, la repetibilidad sin reinicio requiere estrategia adicional que debe validarse y documentarse, no suponerse. Los casos con acumulación usan pasos dentro del mismo caso. El día de pruebas se considera sin transferencias previas del día; comprobarlo antes. Para los casos con rechazo se asume que el débito retenido se contabiliza en cupo hasta la decisión.

**Códigos:** éxito de creación `201`; decisión `200`; error de regla de creación `400`; acceso no autenticado `401`, rol prohibido `403`, transferencia inexistente `404`, decisión sobre estado final `409`. Para operaciones de acceso a recursos ajenos, aceptar `403` o `404` si el contrato de seguridad lo define así; registrar la elección. En errores verificar cuerpo `{codigo,mensaje}` sin trazas, además de no mutación.

## 4. Casos de prueba (15)

**Leyenda:** `AUTO-W` = seleccionado para Playwright (4); `AUTO-A` = seleccionado para Karate API (4); `M` = manual/diseño adicional. La selección es por criticidad y valor de regresión. Cada caso contiene datos concretos, pasos y oráculo.

### CP-01 [AUTO-W] Monto mínimo aceptado, cuenta exenta
- **Técnica / reglas:** valores límite + partición válida; RN-01, RN-04, RN-05.
- **Datos:** cliente01; origen `45100100011`; destino `11` Arriendo; monto `$1.000`; concepto `Pago arriendo`.
- **Pasos:** iniciar sesión; crear y confirmar transferencia; consultar cuentas e historial.
- **Esperado:** `201`, APROBADA, GMF `$0`, débito `$1.000`, saldo `$39.999.000`; cupo usado `$1.000`, disponible `$29.999.000`.

### CP-02 [AUTO-A] Monto por debajo del mínimo
- **Técnica / reglas:** valores límite + partición inválida; RN-01, RN-12.
- **Datos:** cliente02; origen `45100200011`; destino `21`; monto `$999`; concepto `Pago arriendo`.
- **Pasos:** enviar POST de transferencia; consultar saldo/cupo.
- **Esperado:** `400` con código y mensaje, sin transferencia; GMF `$0`; saldo `$40.000.000`, cupo disponible `$30.000.000`.

### CP-03 [M] Monto máximo aceptado, cuenta exenta
- **Técnica / reglas:** valor límite superior; RN-01, RN-04, RN-06.
- **Datos:** cliente03; origen `45100300011`; destino `31`; monto `$20.000.000`; concepto `Pago proveedor`.
- **Esperado:** `201`, APROBADA; GMF `$0`, saldo `$20.000.000`; cupo usado `$20.000.000`, disponible `$10.000.000`.

### CP-04 [AUTO-A] Monto superior al máximo
- **Técnica / reglas:** valor límite + partición inválida; RN-01, RN-12.
- **Datos:** cliente04; origen `45100400011`; destino `41`; monto `$20.000.001`; concepto `Pago proveedor`.
- **Esperado:** `400`, cuerpo de error; saldo `$40.000.000`, cupo disponible `$30.000.000`.

### CP-05 [AUTO-W] GMF y saldo insuficiente por impuesto
- **Técnica / reglas:** tabla de decisión (saldo cubre monto, pero no monto+GMF); RN-04, RN-05.
- **Datos:** cliente05; origen corriente `45100500029` con `$5.020.000`; destino `51`; monto `$5.000.001`; concepto `Pago servicio`.
- **Cálculo:** GMF matemático `$20.000,004`; débito matemático `$5.020.001,004`, superior al saldo. **Supuesto de redondeo:** el contrato no define redondeo del GMF para montos que producen fracciones de peso. Independientemente de redondear a peso inferior o superior, el débito supera el saldo.
- **Esperado:** rechazo `400`, sin débito, saldo `$5.020.000`, cupo disponible `$30.000.000`. Registrar por separado la política exacta de redondeo para futuros oráculos.

### CP-06 [AUTO-A] GMF correcto en cuenta no exenta
- **Técnica / reglas:** particiones exenta/no exenta + tabla de decisión; RN-04, RN-05.
- **Datos:** cliente06; origen corriente `45100600029`; destino `61`; monto `$1.000.000`; concepto `Pago factura`.
- **Esperado:** `201`, APROBADA; GMF `$4.000`; débito `$1.004.000`; saldo `$4.016.000`; cupo usado `$1.000.000`, disponible `$29.000.000`.

### CP-07 [AUTO-W] Cupo diario exacto y exceso por $1
- **Técnica / reglas:** valores límite + secuencia de estados de cupo; RN-01, RN-06.
- **Datos:** cliente07; origen ahorros `45100700011`; destino `71`; conceptos `Pago uno`, `Pago dos`, `Pago tres`; montos sucesivos `$20.000.000`, `$10.000.000`, `$1.000`.
- **Esperado:** primeras dos `201`, APROBADA, GMF `$0`; saldos `$20.000.000` y `$10.000.000`; cupo usado `$30.000.000`, disponible `$0`. Tercera `400` por cupo, sin cambio de saldo (`$10.000.000`) ni cupo. Nota: el mínimo permitido es `$1.000`, por lo que el exceso probado es `$1.000`, no `$1`.

### CP-08 [AUTO-A] Umbral antifraude en destino reciente
- **Técnica / reglas:** valores límite + tabla de decisión (monto ≥10M y antigüedad <24h); RN-07, RN-08.
- **Datos:** cliente08; origen ahorros `45100800011`; destino `83` Nueva inscrita; monto `$10.000.000`; concepto `Pago excepcional`.
- **Esperado:** `201`, RETENIDA; GMF `$0`, débito inmediato `$10.000.000`, saldo `$30.000.000`; cupo usado `$10.000.000`, disponible `$20.000.000`.

### CP-09 [AUTO-W] Bajo el umbral antifraude, destino reciente
- **Técnica / reglas:** valor límite inferior + tabla de decisión; RN-07.
- **Datos:** cliente09; origen ahorros `45100900011`; destino `93` Nueva inscrita; monto `$9.999.999`; concepto `Pago extraordinario`.
- **Esperado:** `201`, APROBADA; GMF `$0`; saldo `$30.000.001`; cupo usado `$9.999.999`, disponible `$20.000.001`.

### CP-10 [M] Destino antiguo no se retiene aunque monto sea alto
- **Técnica / reglas:** tabla de decisión; RN-07.
- **Datos:** cliente10; origen ahorros `45101000011`; destino `101` Arriendo (40 días); monto `$10.000.000`; concepto `Pago contrato`.
- **Esperado:** `201`, APROBADA; GMF `$0`, saldo `$30.000.000`; cupo usado `$10.000.000`, disponible `$20.000.000` **si no hay operaciones de hoy**. Las 3 RETENIDA de ayer no consumen cupo de hoy.

### CP-11 [M] Rechazo de retenida devuelve débito y libera cupo
- **Técnica / reglas:** transición de estados + tabla de decisión; RN-04, RN-07, RN-08, RN-09.
- **Datos:** cliente01; origen ahorros `45100100011`; destino `13` reciente; monto `$10.000.000`; concepto `Pago por revisar`; supervisor01 rechaza con motivo `Operación no validada`.
- **Esperado:** al crear `201` RETENIDA, saldo `$30.000.000`, cupo disponible `$20.000.000`; al rechazar `200` RECHAZADA, saldo restaurado `$40.000.000`, cupo disponible `$30.000.000`; segunda decisión `409`, sin doble devolución. **Caso aislado de CP-01**.

### CP-12 [M] Aprobación de retenida y estado final inmutable
- **Técnica / reglas:** transición de estados; RN-07, RN-08, RN-09.
- **Datos:** cliente02; origen ahorros `45100200011`; destino `23` reciente; monto `$10.000.000`; concepto `Pago por validar`; supervisor02 aprueba.
- **Esperado:** creación RETENIDA con saldo `$30.000.000`; decisión `200` APROBADA sin segundo débito; saldo sigue `$30.000.000`, cupo disponible `$20.000.000`; posterior rechazo `409`, sin reversión. **Caso aislado de CP-02**.

### CP-13 [M] Cliente no puede decidir una transferencia retenida
- **Técnica / reglas:** partición de roles + transición prohibida; RN-02, RN-09, RN-12.
- **Datos:** cliente03; origen ahorros `45100300011`; destino `33`; monto `$10.000.000`; concepto `Pago pendiente`; usar token de cliente03 para PATCH de su transferencia con `RECHAZAR`, motivo `Operación no autorizada`.
- **Esperado:** creación RETENIDA, saldo `$30.000.000`; PATCH `403`, estado sigue RETENIDA, saldo `$30.000.000`, cupo disponible `$20.000.000`; respuesta sanitizada. **Caso aislado de CP-03**.

### CP-14 [M] Cliente no puede transferir desde cuenta ajena ni ver historial ajeno
- **Técnica / reglas:** particiones autorizadas/no autorizadas; RN-02, RN-10, RN-12.
- **Datos:** token cliente04; origen ajeno `45100500011` (cliente05); destino `41` (inscrito de cliente04); monto `$1.000`; concepto `Pago indebido`; consultar historial filtrando cuenta ajena.
- **Esperado:** creación rechazada `400` según contrato de POST por regla incumplida, o `403` si política de autorización lo especifica; ningún débito: cliente05 conserva `$40.000.000`; cliente04 conserva `$40.000.000`; cupos intactos. Historial no expone registros de cliente05; destinos visibles con patrón `****1234` (últimos cuatro reales). No inferir un número de destino completo no suministrado.

### CP-15 [M] Historial paginado, filtros y enmascaramiento
- **Técnica / reglas:** particiones de paginación y estados; RN-10, RN-12; flujo de historial.
- **Datos:** comercial01; origen `45109900017`; destinos: 5 proveedores existentes (IDs consultados en `/api/cuentas`); monto `$1.000` **solo si se crea una nueva transferencia para validar orden**; concepto `Pago control`; consulta `GET /api/transferencias?pagina=1&tamano=20` y `?pagina=1&tamano=50`.
- **Esperado:** inicialmente `total=15000` si no se han agregado operaciones, `items` de 20 y 50 respectivamente, orden descendente; cada destino enmascarado, sin registros ajenos. Si se crea la operación, GMF `$4`, saldo `$949.998.996`, cupo disponible `$29.999.000`, total `15001` y nueva transferencia primera. El filtro por cuenta origen solo devuelve `45109900017`; un filtro por estado solo devuelve ese estado. **No asumir que el historial semilla fue creado hoy.**

## 5. Cobertura, automatización y ejecución

- **Playwright (4):** CP-01, CP-05, CP-07, CP-09. Comprueban límites, mensajes, cupo visible, confirmación y saldo de la interfaz.
- **Karate API (4):** CP-02, CP-04, CP-06, CP-08. Comprueban validaciones de contrato, GMF exacto y retención crítica.
- **Diseño manual/complementario (7):** CP-03, CP-10 a CP-15. **Deuda explícita:** automatizar primero CP-11, CP-12, CP-13 y CP-14 en la siguiente iteración por criticidad de reversión y autorización; el límite de 8 automatizaciones de la prueba técnica impide cubrir todo ahora.
- **Trazabilidad:** RN-01 CP-01/02/03/04/07; RN-02 CP-13/14; RN-03 todos los POST con concepto válido (faltan bordes de 2/3/60/61); RN-04 CP-01/05/06/11/15; RN-05 CP-01/05/06; RN-06 CP-07/08/11; RN-07 CP-08/09/10/11/12; RN-08 CP-08/11/12; RN-09 CP-11/12/13; RN-10 CP-14/15; RN-12 CP-02/04/05/13/14. RN-11 requiere pruebas específicas posteriores.

### Pruebas no funcionales separadas de los 15 casos

- **Historial:** Karate/Gatling según consigna; 20 usuarios concurrentes durante 60 s, dataset representativo de hasta 50.000 registros, p95 ≤800 ms, error <1%; registrar throughput (solicitudes/s). `comercial01` tiene 15.000, **no equivale** al dataset de 50.000; la prueba de capacidad máxima requiere preparación autorizada o registrar brecha.
- **Creación:** 10 usuarios concurrentes, p95 ≤1.000 ms, requisito adicional de `ESPECIFICACION.md`; controlar mutación de datos y cupo.
- **Accesibilidad:** comprobar etiquetas asociadas, errores textuales y WCAG 2.2 AA en las tres pantallas; el cumplimiento completo requiere auditoría complementaria.

## 6. Entrada, salida, defectos y dictamen

**Entrada:** contenedor y API accesibles, usuarios semilla verificables, credenciales parametrizadas, reloj de Colombia y dataset conocido, aislamiento demostrado. **Salida para recomendar liberación:** 100% de los 8 casos automatizados ejecutados y trazados; ningún defecto crítico/alto abierto en dinero, cupo, antifraude o permisos; evidencia de reversión y autorización; umbrales de rendimiento cumplidos; hallazgos residuales aceptados formalmente por comité. No confundir casos diseñados con ejecutados.

**Defectos:** ID, regla/caso, precondiciones, pasos, entrada, respuesta observada, esperado calculado, evidencia enmascarada, severidad, prioridad, reproducibilidad y causa probable; vincular en `DEFECTOS.md` y `TRAZABILIDAD.md`.

**Fuera de alcance:** acreditación en banco destino (RN-13), tope mensual de exención GMF, pruebas de penetración avanzadas, cambios al sistema. **Pendientes explícitos:** RN-03 límites, RN-11 expiración y sesión única, concurrencia del cupo, corte de medianoche Colombia, borde exacto de 24 horas, redondeo GMF, motivo de rechazo 9/10/200/201 caracteres, IDs inexistentes, errores 401/404/409, otras variantes de navegadores y auditoría WCAG completa.

**Dictamen actual: NO LIBERAR la versión 1.4.0.** En la ejecución de la suite UI Playwright, CP-01 y CP-09 aprobaron; CP-05 y CP-07 fallaron y confirmaron DEF-001 (transferencia aprobada con saldo final de -$1 al exceder los fondos disponibles incluyendo GMF) y DEF-002 (rechazo del límite máximo inclusivo de $20.000.000). Ambos defectos permanecen abiertos y bloquean la liberación. Reconsiderar el dictamen únicamente después de corregirlos y repetir CP-05 y CP-07 satisfactoriamente, verificando que CP-05 no produzca mutación y completando en CP-07 la comprobación del cupo exacto y su exceso. Karate/API y Gatling/rendimiento no se ejecutaron; tampoco se completó el resto de la regresión ni la evaluación de requisitos no funcionales, por lo que su resultado sigue pendiente y no puede considerarse aprobado.

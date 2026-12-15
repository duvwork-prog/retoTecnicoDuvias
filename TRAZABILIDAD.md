# Trazabilidad de pruebas y dictamen preliminar

| Requisito | Caso | Resultado de ejecución | Defecto |
|---|---|---|---|
| RN-01, RN-04, RN-05 | CP-01 | **Aprobado:** HTTP 201 APROBADA, GMF $0, saldo $39.999.000 y cupo disponible $29.999.000. | — |
| RN-04, RN-05, RN-12 | CP-05 | **Fallido:** esperaba HTTP 400 sin mutación; observó HTTP 201 APROBADA, GMF $20.000 y saldo -$1. | DEF-001 |
| RN-01, RN-06 | CP-07 | **Fallido:** con saldo $40.000.000 y cupo disponible $30.000.000, HTTP 400 rechaza $20.000.000, aunque RN-01 lo incluye. Por ese rechazo no se pudieron completar el límite exacto del cupo ni el exceso. | DEF-002 |
| RN-07 | CP-09 | **Aprobado:** HTTP 201 APROBADA para $9.999.999 a destino reciente; GMF $0, saldo $30.000.001 y cupo disponible $20.000.001. | — |

## Dictamen preliminar

**NO LIBERAR la versión 1.4.0.** CP-05 reprodujo un defecto crítico de integridad financiera: la transferencia se aprobó y dejó el saldo en -$1 pese a que el débito total excedía los fondos. CP-07 confirmó además un defecto alto: el monto máximo inclusivo de $20.000.000 se rechaza con datos semilla limpios. La recomendación solo puede reconsiderarse tras corregir ambos defectos, repetir los casos y verificar no mutación en CP-05, además de ejecutar satisfactoriamente los demás casos y requisitos no funcionales. Este dictamen es preliminar; el rendimiento, la cobertura de API y el resto de la regresión aún no se han evaluado aquí.
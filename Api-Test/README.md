# Pruebas API de Banco Altamira con Karate y Gradle

Suite de los casos `CP-02`, `CP-04`, `CP-06` y `CP-08` de `PLAN-PRUEBAS.md`. Los escenarios se escriben en Gherkin como archivos `.feature` de Karate, que incorpora el motor Cucumber para ejecutarlos. Las cuatro features se ejecutan en paralelo con JUnit 5.

## Requisitos

- Java 11 o superior.
- Acceso a Maven Central la primera vez para descargar Gradle/Karate.
- Sistema bajo prueba disponible en `http://localhost:8095` (o configurar `BANK_BASE_URL`).
- Variable `BANK_PASSWORD` definida con la clave del entorno de pruebas. No se guarda en el repositorio.

## Ejecucion

En PowerShell, define `BANK_PASSWORD` en la sesion. Ejecuta las pruebas funcionales con:

```powershell
./gradlew.bat test
```

Para ejecutar Karate y luego la prueba de rendimiento Gatling en un solo comando:

```powershell
./gradlew.bat check
```

La tarea `gatlingHistory` mantiene 20 usuarios virtuales consultando la primera pagina del historial (`tamano=50`) durante 60 segundos. Falla si p95 supera 800 ms o si la tasa de solicitudes fallidas es igual o superior a 1 %. El HTML de Gatling, con p95, solicitudes por segundo y tasa de error, queda en `build/reports/gatling/`.

La autenticacion se realiza una vez antes de la carga con `BANK_PERF_USER` (por defecto `comercial01`) y `BANK_PASSWORD`; el mismo token se comparte entre usuarios virtuales para no invalidarlo con nuevos logins, conforme a la regla de sesion unica. El preflight registra el `total` de historial disponible. El seed empresarial entrega 15.000 registros, por lo que no demuestra el requisito de hasta 50.000 sin preparar un dataset de ese volumen.

La URL base de la API tiene como valor predeterminado `http://localhost:8095/api`. Para otro entorno:

```powershell
$env:BANK_BASE_URL = 'https://servidor-de-pruebas/api'
```

Los usuarios semilla se mantienen en los escenarios porque son datos de prueba, no secretos. La clave se obtiene exclusivamente del entorno. Para ejecutarlo en CI, crea `BANK_PASSWORD` como secreto del pipeline.

## Independencia y datos

Cada caso usa un cliente distinto (`cliente02`, `cliente04`, `cliente06` y `cliente08`), por lo que las ejecuciones paralelas no comparten cuentas. `CP-02` y `CP-04` comparan saldo y cupo antes/despues y no deben mutar datos. `CP-06` y `CP-08` verifican el delta respecto del estado observado al inicio, en vez de asumir que el sistema fue reiniciado.

Los dos casos exitosos consumen cupo y saldo de sus cuentas semilla. Una ejecucion completa repetida dos veces sin reiniciar cabe en los saldos y el cupo diario iniciales. No se intenta limpiar ni revertir datos por endpoints no especificados; otras repeticiones quedan sujetas al cupo diario disponible. Cuando el entorno requiera volver al estado semilla, reinicia el sistema mediante el procedimiento autorizado del paquete.

Si una validacion falla, JUnit muestra el escenario Karate y el detalle de la asercion. Reportes HTML y logs quedan bajo `build/karate-reports/` y `build/reports/tests/test/`.
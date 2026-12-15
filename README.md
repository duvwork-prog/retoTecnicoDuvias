# Automatización de transferencias

Suite de interfaz Playwright + TypeScript para CP-01, CP-05, CP-07 y CP-09 de `PLAN-PRUEBAS.md`. Está organizada en páginas POM (`pages/`) y clases de interacciones (`interactions/`); los tests llaman a flujos de página, no a locators ni a interacciones individuales.

## Preparación

1. Instala dependencias con `npm ci`.
2. Levanta el sistema bajo prueba en `http://localhost:8095` y confirma que responde en `/index.html`.
3. Configura la contraseña y los pools de usuarios semilla mediante variables de entorno. Los pools deben mantenerse separados para conservar el aislamiento entre escenarios:

```powershell
$env:E2E_PASSWORD = '<clave de los usuarios semilla>'
$env:E2E_CP01_USERS = 'cliente01,cliente02'
$env:E2E_CP05_USERS = 'cliente03,cliente04'
$env:E2E_CP07_USERS = 'cliente05,cliente06,cliente10'
$env:E2E_CP09_USERS = 'cliente07,cliente08'
```

La URL puede cambiarse con `E2E_BASE_URL`. No se guardan credenciales en el código ni en el repositorio.

## Ejecución

```powershell
npm test
```

Ejecuta Chromium en paralelo. Se pueden filtrar los casos con `npx playwright test --grep @positive` o `npx playwright test --grep @negative`.

## Aislamiento y repetibilidad

Cada caso usa su propio pool de clientes, sin solapamiento con los otros, para evitar interferencia entre pruebas paralelas y sus sesiones únicas. Antes de mutar, busca en orden un cliente que conserve el saldo y cupo semilla. Los pools configurados tienen dos clientes por caso (CP-07 tiene tres), por lo que permiten dos ejecuciones consecutivas sin reiniciar; luego hay que restaurar semillas porque cada caso consume datos. CP-05 puede mutar saldo si el sistema incumple el rechazo esperado.

CP-07 utiliza los importes definidos en el plan: tras completar $30.000.000, se intenta una tercera transferencia mínima de $1.000. El exceso observable es $1.000 (el plan aclara que no es posible exceder por $1 porque RN-01 fija un mínimo de $1.000).
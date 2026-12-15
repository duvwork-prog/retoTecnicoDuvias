import { expect, Page, test } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage';
import { TransferPage } from '../pages/TransferPage';

interface SeededCustomer {
  accountNumber: string;
  transferPage: TransferPage;
}

function requiredEnvironmentVariable(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Falta la variable de entorno ${name}. Consulta README.md para preparar la ejecución.`);
  }
  return value;
}

async function findSeededCustomer(
  page: Page,
  candidateUsersVariable: string,
  accountType: 'savings' | 'checking',
): Promise<SeededCustomer> {
  const loginPage = new LoginPage(page);
  const transferPage = new TransferPage(page);
  const candidates = requiredEnvironmentVariable(candidateUsersVariable)
    .split(',')
    .map((username) => username.trim())
    .filter(Boolean);
  const password = requiredEnvironmentVariable('E2E_PASSWORD');

  for (const username of candidates) {
    const customerNumber = username.match(/^cliente(\d{2})$/)?.[1];
    if (!customerNumber) {
      throw new Error(`${candidateUsersVariable} debe contener usuarios con formato clienteNN.`);
    }

    await loginPage.abrirPantallaLogin();
    await loginPage.loguearseConCredenciales(username, password);

    const accountNumber = accountType === 'savings'
      ? `4510${customerNumber}00011`
      : `4510${customerNumber}00029`;
    const state = await transferPage.leerEstadoCuenta(accountNumber);
    const expectedBalance = accountType === 'savings' ? 40_000_000 : 5_020_000;

    if (state.saldo === expectedBalance && state.cupoDisponible === 30_000_000) {
      return { accountNumber, transferPage };
    }
  }

  throw new Error(
    `No hay cliente semilla limpio en ${candidateUsersVariable}; cada candidato debe conservar saldo inicial y cupo de $30.000.000.`,
  );
}

test('CP-01 @positive Monto mínimo aceptado en cuenta exenta', async ({ page }) => {
  const customer = await findSeededCustomer(page, 'E2E_CP01_USERS', 'savings');
  const transferPage = customer.transferPage;
  const result = await transferPage.crearTransferencia({
    cuentaOrigen: customer.accountNumber,
    destino: 'Arriendo',
    monto: 1_000,
    concepto: 'Pago arriendo',
  });

  expect(result.httpStatus, 'CP-01 debe crear una transferencia válida con HTTP 201.').toBe(201);
  expect(result.response.estado).toBe('APROBADA');
  expect(result.response.gmf).toBe(0);
  expect(result.response.saldo_resultante).toBe(39_999_000);
  expect(result.saldoInicial).toBe(40_000_000);
  expect(result.saldoVisibleFinal).toBe(39_999_000);
  expect(result.cupoDisponibleFinal).toBe(29_999_000);
});

test('CP-05 @negative Debe rechazar cuando el GMF excede el saldo disponible', async ({ page }) => {
  const customer = await findSeededCustomer(page, 'E2E_CP05_USERS', 'checking');
  const transferPage = customer.transferPage;
  const result = await transferPage.crearTransferencia({
    cuentaOrigen: customer.accountNumber,
    destino: 'Arriendo',
    monto: 5_000_001,
    concepto: 'Pago servicio',
  });

  expect(
    result.httpStatus,
    `CP-05 debe responder 400 y no debitar fondos. Respuesta UI/API observada: ${result.message}`,
  ).toBe(400);
  expect(result.response.codigo).toBeTruthy();
  expect(result.response.mensaje).toBeTruthy();
  expect(result.saldoInicial).toBe(5_020_000);
  expect(result.saldoVisibleFinal).toBe(5_020_000);
  expect(result.cupoDisponibleFinal).toBe(30_000_000);
});

test('CP-07 @positive @negative Cupo diario exacto y rechazo de exceso', async ({ page }) => {
  const customer = await findSeededCustomer(page, 'E2E_CP07_USERS', 'savings');
  const transferPage = customer.transferPage;

  const first = await transferPage.crearTransferencia({
    cuentaOrigen: customer.accountNumber,
    destino: 'Arriendo',
    monto: 20_000_000,
    concepto: 'Pago uno',
  });
  expect(first.saldoInicial, 'CP-07 inicia con saldo semilla.').toBe(40_000_000);
  expect(first.cupoDisponibleInicial, 'CP-07 inicia con cupo diario completo.').toBe(30_000_000);
  expect(
    first.httpStatus,
    `La primera transferencia debe ser aceptada. Saldo inicial: ${first.saldoInicial}; cupo inicial: ${first.cupoDisponibleInicial}; observado: ${first.message}`,
  ).toBe(201);
  expect(first.response.estado).toBe('APROBADA');
  expect(first.response.saldo_resultante).toBe(20_000_000);

  const second = await transferPage.crearTransferencia({
    cuentaOrigen: customer.accountNumber,
    destino: 'Arriendo',
    monto: 10_000_000,
    concepto: 'Pago dos',
  });
  expect(second.httpStatus, `La transferencia que completa el cupo debe ser aceptada. Observado: ${second.message}`).toBe(201);
  expect(second.response.estado).toBe('APROBADA');
  expect(second.response.saldo_resultante).toBe(10_000_000);
  expect(second.cupoDisponibleFinal).toBe(0);

  const excess = await transferPage.crearTransferencia({
    cuentaOrigen: customer.accountNumber,
    destino: 'Arriendo',
    monto: 1_000,
    concepto: 'Pago tres',
  });

  expect(excess.httpStatus, 'El exceso de cupo debe rechazarse sin alterar el saldo.').toBe(400);
  expect(excess.saldoVisibleFinal).toBe(10_000_000);
  expect(excess.cupoDisponibleFinal).toBe(0);
});

test('CP-09 @positive Monto inferior al umbral antifraude hacia destino reciente', async ({ page }) => {
  const customer = await findSeededCustomer(page, 'E2E_CP09_USERS', 'savings');
  const transferPage = customer.transferPage;
  const result = await transferPage.crearTransferencia({
    cuentaOrigen: customer.accountNumber,
    destino: 'Nueva inscrita',
    monto: 9_999_999,
    concepto: 'Pago extraordinario',
  });

  expect(result.httpStatus, 'CP-09 debe crear la transferencia con HTTP 201.').toBe(201);
  expect(result.response.estado).toBe('APROBADA');
  expect(result.response.gmf).toBe(0);
  expect(result.response.saldo_resultante).toBe(30_000_001);
  expect(result.saldoVisibleFinal).toBe(30_000_001);
  expect(result.cupoDisponibleFinal).toBe(20_000_001);
});
import { expect, Page } from '@playwright/test';

export interface TransferScenario {
  cuentaOrigen: string;
  destino: string;
  monto: number;
  concepto: string;
}

export interface TransferExecution {
  httpStatus: number;
  response: Record<string, unknown>;
  message: string;
  saldoInicial: number;
  saldoVisibleFinal: number;
  cupoDisponibleInicial: number;
  cupoDisponibleFinal: number;
}

export interface TransferAccountState {
  saldo: number;
  cupoDisponible: number;
}

export class TransferInteractions {
  constructor(private readonly page: Page) {}

  async seleccionarCuentaOrigen(numeroCuenta: string): Promise<void> {
    const select = this.page.getByRole('combobox').nth(0);
    const option = select.locator('option').filter({ hasText: numeroCuenta }).first();
    const value = await option.getAttribute('value');

    if (!value) {
      throw new Error(`No se encontró la cuenta origen ${numeroCuenta} en la interfaz.`);
    }

    await select.selectOption(value);
  }

  async seleccionarDestino(alias: string): Promise<void> {
    const select = this.page.getByRole('combobox').nth(1);
    const option = select.locator('option').filter({ hasText: alias }).first();
    const value = await option.getAttribute('value');

    if (!value) {
      throw new Error(`No se encontró el destino inscrito ${alias} en la interfaz.`);
    }

    await select.selectOption(value);
  }

  async diligenciarMonto(monto: number): Promise<void> {
    await this.page.getByRole('textbox', { name: 'Monto en pesos' }).fill(String(monto));
  }

  async diligenciarConcepto(concepto: string): Promise<void> {
    await this.page.getByRole('textbox', { name: 'Concepto' }).fill(concepto);
  }

  async confirmarTransferencia(): Promise<{ httpStatus: number; response: Record<string, unknown> }> {
    await this.page.getByRole('button', { name: 'Revisar transferencia' }).click();
    await expect(this.page.getByRole('region', { name: 'Confirma la transferencia' })).toBeVisible();

    const responsePromise = this.page.waitForResponse((response) =>
      response.url().includes('/api/transferencias') && response.request().method() === 'POST',
    );
    await this.page.getByRole('button', { name: 'Confirmar' }).click();

    const response = await responsePromise;
    const responseBody = await response.json().catch(() => ({}));
    await expect(this.page.getByRole('region', { name: 'Confirma la transferencia' })).toBeHidden();

    return {
      httpStatus: response.status(),
      response: responseBody as Record<string, unknown>,
    };
  }

  async crearTransferencia(scenario: TransferScenario): Promise<TransferExecution> {
    await this.seleccionarCuentaOrigen(scenario.cuentaOrigen);
    await this.seleccionarDestino(scenario.destino);

    const saldoInicial = this.parseCurrency(
      await this.selectedSourceOptionText(scenario.cuentaOrigen),
    );
    const cupoDisponibleInicial = this.parseCurrency(await this.readDailyLimit());

    await this.diligenciarMonto(scenario.monto);
    await this.diligenciarConcepto(scenario.concepto);
    const result = await this.confirmarTransferencia();
    const expectedBalance = Number(result.response.saldo_resultante);

    if (result.httpStatus === 201 && Number.isFinite(expectedBalance)) {
      await expect
        .poll(async () => this.parseCurrency(await this.selectedSourceOptionText(scenario.cuentaOrigen)))
        .toBe(expectedBalance);
      await expect
        .poll(async () => this.parseCurrency(await this.readDailyLimit()))
        .toBe(cupoDisponibleInicial - scenario.monto);
    }

    return {
      ...result,
      message: this.getLastMainMessage(await this.page.getByRole('main').innerText()),
      saldoInicial,
      saldoVisibleFinal: this.parseCurrency(await this.selectedSourceOptionText(scenario.cuentaOrigen)),
      cupoDisponibleInicial,
      cupoDisponibleFinal: this.parseCurrency(await this.readDailyLimit()),
    };
  }

  async leerEstadoCuenta(cuentaOrigen: string): Promise<TransferAccountState> {
    await this.seleccionarCuentaOrigen(cuentaOrigen);
    return {
      saldo: this.parseCurrency(await this.selectedSourceOptionText(cuentaOrigen)),
      cupoDisponible: this.parseCurrency(await this.readDailyLimit()),
    };
  }

  private async selectedSourceOptionText(numeroCuenta: string): Promise<string> {
    const option = this.page
      .getByRole('combobox')
      .nth(0)
      .locator('option')
      .filter({ hasText: numeroCuenta })
      .first();
    return (await option.innerText()).replace(/\s+/g, ' ');
  }

  private async readDailyLimit(): Promise<string> {
    const limit = this.page.getByText(/Cupo diario disponible:/i);
    return limit.innerText();
  }

  private parseCurrency(text: string): number {
    const amount = text.match(/\$\s*(-?[\d.]+)/)?.[1];
    if (!amount) {
      throw new Error(`No se pudo leer un valor monetario de la interfaz: "${text}".`);
    }
    return Number(amount.replace(/\./g, ''));
  }

  private getLastMainMessage(mainText: string): string {
    const lines = mainText.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    return lines[lines.length - 1] ?? '';
  }
}
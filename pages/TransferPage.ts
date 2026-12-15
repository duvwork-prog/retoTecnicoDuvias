import { Page } from '@playwright/test';
import {
  TransferExecution,
  TransferAccountState,
  TransferInteractions,
  TransferScenario,
} from '../interactions/TransferInteractions';

export class TransferPage {
  private readonly interactions: TransferInteractions;

  constructor(page: Page) {
    this.interactions = new TransferInteractions(page);
  }

  async crearTransferencia(scenario: TransferScenario): Promise<TransferExecution> {
    return this.interactions.crearTransferencia(scenario);
  }

  async leerEstadoCuenta(cuentaOrigen: string): Promise<TransferAccountState> {
    return this.interactions.leerEstadoCuenta(cuentaOrigen);
  }
}
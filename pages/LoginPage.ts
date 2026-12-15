import { Page } from '@playwright/test';
import { LoginInteractions } from '../interactions/LoginInteractions';

export class LoginPage {
  private readonly interactions: LoginInteractions;

  constructor(page: Page) {
    this.interactions = new LoginInteractions(page);
  }

  async abrirPantallaLogin(): Promise<void> {
    await this.interactions.abrirPantallaLogin();
  }

  async loguearseConCredenciales(usuario: string, contrasena: string): Promise<void> {
    await this.interactions.loguearseConCredenciales(usuario, contrasena);
  }
}
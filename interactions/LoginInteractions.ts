import { expect, Page } from '@playwright/test';

export class LoginInteractions {
  constructor(private readonly page: Page) {}

  async abrirPantallaLogin(): Promise<void> {
    await this.page.goto('/index.html');
  }

  async diligenciarUsuario(usuario: string): Promise<void> {
    await this.page.getByRole('textbox', { name: 'Usuario' }).fill(usuario);
  }

  async diligenciarContrasena(contrasena: string): Promise<void> {
    await this.page.getByRole('textbox', { name: 'Clave' }).fill(contrasena);
  }

  async clicEnBotonLogin(): Promise<void> {
    await this.page.getByRole('button', { name: 'Ingresar' }).click();
  }

  async loguearseConCredenciales(usuario: string, contrasena: string): Promise<void> {
    await this.diligenciarUsuario(usuario);
    await this.diligenciarContrasena(contrasena);
    await this.clicEnBotonLogin();
    await expect(this.page).toHaveURL(/\/transferir\.html$/);
  }
}
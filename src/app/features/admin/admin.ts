import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-admin',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <h1>Administração</h1>
    <nav aria-label="Administração">
      <a routerLink="usuarios" routerLinkActive="ativo" ariaCurrentWhenActive="page">Usuários</a>
      <a routerLink="tipos" routerLinkActive="ativo" ariaCurrentWhenActive="page">Tipos</a>
      <a routerLink="bairros" routerLinkActive="ativo" ariaCurrentWhenActive="page">Bairros</a>
    </nav>
    <router-outlet />
  `,
  styles: `
    :host {
      display: block;
      max-width: 800px;
    }
    nav {
      display: flex;
      margin: 16px 0 24px;
      border-bottom: 1px solid var(--cor-borda);
    }
    nav a {
      padding: 0 16px;
      border-bottom: 3px solid transparent;
      color: var(--cor-texto-secundario);
      line-height: 44px;
      text-decoration: none;
    }
    nav .ativo {
      border-color: var(--cor-primaria);
      color: var(--cor-texto);
      font-weight: 600;
    }
  `,
})
export class Admin {}

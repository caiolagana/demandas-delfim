import { Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';

/** Moldura das telas sem menu: entrar, cadastro, recuperação, privacidade. */
@Component({
  selector: 'app-moldura-acesso',
  imports: [RouterLink, RouterOutlet],
  template: `
    <header><a routerLink="/">Demandas Delfim Moreira</a></header>
    <main><router-outlet /></main>
  `,
  styles: `
    header {
      display: flex;
      align-items: center;
      height: var(--altura-cabecalho);
      padding: 0 16px;
      background: var(--cor-primaria);
    }
    header a {
      color: var(--cor-sobre-primaria);
      font-size: 1.125rem;
      font-weight: 700;
      text-decoration: none;
    }
    main {
      max-width: 448px;
      margin: 0 auto;
      padding: 32px 16px;
    }
  `,
})
export class MolduraAcesso {}

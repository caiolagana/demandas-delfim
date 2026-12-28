import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Atualizacao } from '../core/atualizacao';

interface ItemMenu {
  rota: string;
  rotulo: string;
  /** Traçado SVG em uma grade de 24x24. */
  icone: string;
}

@Component({
  selector: 'app-layout',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './layout.html',
  styleUrl: './layout.scss',
})
export class Layout {
  protected readonly atualizacao = inject(Atualizacao);

  protected readonly menu: ItemMenu[] = [
    { rota: '/board', rotulo: 'Board', icone: 'M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z' },
    {
      rota: '/minhas-demandas',
      rotulo: 'Minhas',
      icone: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
    },
    { rota: '/demandas/nova', rotulo: 'Nova', icone: 'M12 5v14M5 12h14' },
    { rota: '/dashboard', rotulo: 'Dashboard', icone: 'M4 20h16M7 16v-5M12 16V6M17 16v-8' },
    {
      rota: '/perfil',
      rotulo: 'Perfil',
      icone: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 20a7 7 0 0 1 14 0',
    },
  ];
}

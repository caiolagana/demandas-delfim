import { Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter, map, pairwise } from 'rxjs';
import { Atualizacao } from '../core/atualizacao';
import { Conta } from '../core/conta';
import { telaDeAcesso } from '../core/guards';
import { Notificacoes } from '../core/notificacoes';
import { Sessao } from '../core/sessao';
import { Perfil, ROTULO_PERFIL } from '../core/usuario';

interface ItemMenu {
  rota: string;
  rotulo: string;
  /** Traçado SVG em uma grade de 24x24. */
  icone: string;
  /** Sem perfis, aparece para todos. As rotas aplicam a mesma restrição. */
  perfis?: Perfil[];
}

@Component({
  selector: 'app-layout',
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './layout.html',
  styleUrl: './layout.scss',
})
export class Layout {
  protected readonly atualizacao = inject(Atualizacao);

  private readonly sessao = inject(Sessao);

  private readonly conta = inject(Conta);
  private readonly conteudo = viewChild.required<ElementRef<HTMLElement>>('conteudo');
  private readonly tela = viewChild.required(RouterOutlet);

  protected readonly perfil = computed(() => {
    const u = this.sessao.usuarioAtual();
    return u && ROTULO_PERFIL[u.perfil];
  });
  protected readonly saindo = signal(false);

  private readonly itens: ItemMenu[] = [
    { rota: '/board', rotulo: 'Board', icone: 'M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z' },
    {
      rota: '/minhas-demandas',
      rotulo: 'Minhas',
      icone: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
      perfis: ['cidadao', 'vereador', 'admin'],
    },
    {
      rota: '/demandas/nova',
      rotulo: 'Nova',
      icone: 'M12 5v14M5 12h14',
      perfis: ['cidadao', 'vereador', 'admin'],
    },
    {
      rota: '/dashboard',
      rotulo: 'Dashboard',
      icone: 'M4 20h16M7 16v-5M12 16V6M17 16v-8',
      perfis: ['vereador', 'executivo', 'admin'],
    },
    {
      rota: '/admin',
      rotulo: 'Admin',
      icone: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
      perfis: ['admin'],
    },
    {
      rota: '/perfil',
      rotulo: 'Perfil',
      icone: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 20a7 7 0 0 1 14 0',
    },
  ];

  protected readonly menu = computed(() => {
    const perfil = this.sessao.usuarioAtual()?.perfil;
    return this.itens.filter((i) => perfil && (!i.perfis || i.perfis.includes(perfil)));
  });

  protected async sair(): Promise<void> {
    // Pergunta sobre alterações não salvas antes de encerrar a sessão, não depois.
    const tela = this.tela().isActivated ? (this.tela().component as { podeSair?(): boolean }) : {};
    if (tela.podeSair && !tela.podeSair()) return;
    this.saindo.set(true);
    try {
      await this.conta.sair();
    } finally {
      this.saindo.set(false);
    }
  }

  constructor() {
    const router = inject(Router);
    inject(Notificacoes).renovar();
    // Ao trocar de tela, leva o foco ao conteúdo, para o leitor de tela não ficar no menu.
    // Entre as abas de administração, o foco permanece na aba.
    router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd),
        map((e) => e.urlAfterRedirects),
        pairwise(),
        takeUntilDestroyed(),
      )
      .subscribe(([de, para]) => {
        if (de !== para && ![de, para].every((u) => u.startsWith('/admin/'))) {
          this.conteudo().nativeElement.focus({ preventScroll: true });
        }
      });
    // Guards só rodam ao navegar: aqui sai do app quem é desativado, ou encerra a
    // sessão em outra aba, durante o uso.
    effect(() => {
      const estado = this.sessao.estado();
      if (this.conta.excluindo()) return;
      if (estado.tipo !== 'ativo' && estado.tipo !== 'carregando') {
        router.navigateByUrl(telaDeAcesso(estado));
      }
    });
  }
}

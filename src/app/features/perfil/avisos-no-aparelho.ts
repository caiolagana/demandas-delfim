import { Component, computed, inject } from '@angular/core';
import { Notificacoes } from '../../core/notificacoes';
import { Sessao } from '../../core/sessao';
import { Acao } from '../../shared/formulario';

@Component({
  selector: 'app-avisos-no-aparelho',
  template: `
    <h2>Notificações</h2>
    <p>{{ explicacao() }}</p>
    @switch (notificacoes.situacao()) {
      @case ('desligadas') {
        <button class="botao" type="button" [disabled]="acao.ocupada()" (click)="ligar()">
          Ativar neste aparelho
        </button>
      }
      @case ('ligadas') {
        <p role="status">Ativadas neste aparelho.</p>
        <button
          class="botao botao-secundario"
          type="button"
          [disabled]="acao.ocupada()"
          (click)="desligar()"
        >
          Desativar
        </button>
      }
      @case ('bloqueadas') {
        <p>
          Estão bloqueadas. Para ativar, permita as notificações deste site nas configurações do
          navegador e recarregue a página.
        </p>
      }
      @case ('instalar') {
        <p>
          No iPhone e no iPad, primeiro instale o app: no Safari, toque em Compartilhar e em
          "Adicionar à Tela de Início". Depois abra o app por lá e volte a esta tela.
        </p>
      }
      @default {
        <p>Não disponíveis neste navegador.</p>
      }
    }
    @if (acao.erro(); as erro) {
      <p class="erro" role="alert">{{ erro }}</p>
    }
  `,
  styles: `
    h2 {
      margin: 32px 0 0;
      font-size: 1.125rem;
    }
    p {
      margin: 8px 0 12px;
    }
  `,
})
export class AvisosNoAparelho {
  protected readonly notificacoes = inject(Notificacoes);
  private readonly sessao = inject(Sessao);
  protected readonly acao = new Acao();

  protected readonly explicacao = computed(() => {
    switch (this.sessao.usuarioAtual()?.perfil) {
      case 'vereador':
        return 'Avisam quando uma demanda é associada a você e a cada mudança no andamento dela.';
      case 'executivo':
        return 'Avisam quando uma demanda é enviada à prefeitura.';
      default:
        return 'Avisam a cada mudança no andamento das suas demandas.';
    }
  });

  protected ligar(): void {
    this.acao.executar(() => this.notificacoes.ligar());
  }
  protected desligar(): void {
    this.acao.executar(() => this.notificacoes.desligar());
  }
}

import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Demanda, camposFaltando, tempoNaEtapa } from '../../core/demanda';
import { Transicao } from '../../core/fluxo';
import { Listas, nomeDe } from '../../core/listas';
import { ROTULO_PERFIL } from '../../core/usuario';

@Component({
  selector: 'app-cartao',
  imports: [RouterLink, DatePipe],
  template: `
    @let d = demanda();
    <a [routerLink]="d.status === 'rascunho' ? ['/demandas', d.id, 'editar'] : ['/demandas', d.id]">
      <span class="topo">
        <strong>{{ tipo() || 'Sem tipo' }}</strong>
        <span class="secundario">{{ d.protocolo }}</span>
      </span>
      <span class="descricao">{{ d.descricao }}</span>
      <span class="secundario">{{ bairro() }}</span>
      @if (d.status === 'rascunho') {
        @if (faltando().length) {
          <span class="secundario">Falta: {{ faltando().join(', ') }}</span>
        }
      } @else {
        <span class="secundario">{{ d.autorNome }} · {{ rotuloPerfil[d.autorPerfil] }}</span>
        @if (d.autorId !== d.vereadorId) {
          <span class="secundario">Vereador: {{ d.vereadorNome }}</span>
        }
      }
      <span class="secundario">
        Criada em {{ d.criadoEm.toDate() | date: 'dd/MM/yyyy' }}
        @if (d.status !== 'rascunho') {
          · nesta etapa {{ tempo() }}
        }
      </span>
    </a>
    @if (d.localizacao || acoes().length) {
      <div class="acoes">
        @for (t of acoes(); track t.para) {
          <button
            class="botao"
            [class.botao-secundario]="!!t.motivo"
            type="button"
            (click)="mover.emit(t)"
          >
            {{ t.para === 'cancelada' ? 'Cancelar' : t.acao }}
          </button>
        }
        @if (d.localizacao) {
          <button class="botao botao-secundario" type="button" (click)="verLocal.emit()">
            Ver local
          </button>
        }
      </div>
    }
  `,
  styles: `
    :host {
      display: block;
      padding: 12px;
      border: 1px solid var(--cor-borda);
      border-radius: var(--raio);
      background: var(--cor-superficie);
    }
    a {
      display: grid;
      gap: 4px;
      color: var(--cor-texto);
      text-decoration: none;
    }
    .topo {
      display: flex;
      justify-content: space-between;
      gap: 8px;
    }
    .descricao {
      display: -webkit-box;
      overflow: hidden;
      overflow-wrap: anywhere;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 3;
    }
    .secundario {
      color: var(--cor-texto-secundario);
      font-size: 0.8125rem;
    }
    .acoes {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-top: 12px;
    }
    .acoes .botao {
      min-height: 36px;
      padding: 0 12px;
      font-size: 0.875rem;
    }
    @media (max-width: 767px) {
      .acoes .botao {
        min-height: 44px;
      }
    }
  `,
})
export class Cartao {
  readonly demanda = input.required<Demanda>();
  readonly acoes = input<Transicao[]>([]);
  readonly mover = output<Transicao>();
  readonly verLocal = output<void>();

  private readonly listas = inject(Listas);
  protected readonly rotuloPerfil = ROTULO_PERFIL;
  protected readonly tipo = computed(() => nomeDe(this.listas.tipos(), this.demanda().tipoId));
  protected readonly bairro = computed(() =>
    nomeDe(this.listas.bairros(), this.demanda().bairroId),
  );
  protected readonly faltando = computed(() => camposFaltando(this.demanda()));
  protected readonly tempo = computed(() => tempoNaEtapa(this.demanda()));
}

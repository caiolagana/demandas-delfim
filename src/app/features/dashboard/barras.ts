import { Component, computed, input, signal } from '@angular/core';

export interface Barra {
  nome: string;
  valor: number;
  /** Texto do valor. Sem ele, mostra o número. */
  texto?: string;
  detalhe?: string;
}

const LIMITE = 8;

/** Barras horizontais com o valor escrito ao lado: a própria lista já serve de tabela. */
@Component({
  selector: 'app-barras',
  template: `
    <ul>
      @for (b of visiveis(); track b.nome) {
        <li>
          <span>{{ b.nome }}</span>
          <span class="valor">
            <strong>{{ b.texto ?? b.valor }}</strong>
            @if (b.detalhe) {
              <span class="detalhe"> · {{ b.detalhe }}</span>
            }
          </span>
          <span class="trilho" aria-hidden="true">
            <span class="barra" [style.width.%]="(100 * b.valor) / maximo()"></span>
          </span>
        </li>
      } @empty {
        <li class="detalhe">Nenhuma demanda no período.</li>
      }
    </ul>
    @if (barras().length > limite) {
      <button class="botao botao-secundario" type="button" (click)="todas.set(!todas())">
        {{ todas() ? 'Ver menos' : 'Ver todos (' + barras().length + ')' }}
      </button>
    }
  `,
  styles: `
    ul {
      display: grid;
      gap: 12px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 2px 12px;
      overflow-wrap: anywhere;
    }
    .valor {
      text-align: right;
    }
    .detalhe {
      color: var(--cor-texto-secundario);
      font-size: 0.875rem;
    }
    .trilho {
      grid-column: 1 / -1;
      height: 12px;
    }
    .barra {
      display: block;
      height: 100%;
      border-radius: 0 4px 4px 0;
      background: var(--cor-grafico-1);
    }
    button {
      margin-top: 16px;
    }
  `,
})
export class Barras {
  readonly barras = input.required<Barra[]>();
  protected readonly limite = LIMITE;
  protected readonly todas = signal(false);
  protected readonly visiveis = computed(() =>
    this.todas() ? this.barras() : this.barras().slice(0, LIMITE),
  );
  protected readonly maximo = computed(() => Math.max(...this.barras().map((b) => b.valor)) || 1);
}

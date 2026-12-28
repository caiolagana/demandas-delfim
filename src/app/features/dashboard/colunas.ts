import { Component, computed, input, signal } from '@angular/core';
import { Coluna, marcas } from './indicadores';

const nomeCurto = new Intl.DateTimeFormat('pt-BR', { month: 'short' });
const nomeLongo = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' });

/** Registradas x entregues por mês ou ano. A legenda mostra os valores da coluna apontada. */
@Component({
  selector: 'app-colunas',
  template: `
    <p class="legenda">
      <span class="periodo">{{ apontada()?.nome ?? 'Total do período' }}</span>
      <span
        ><i class="a"></i> Registradas <strong>{{ valores().registradas }}</strong></span
      >
      <span
        ><i class="b"></i> Entregues <strong>{{ valores().entregues }}</strong></span
      >
    </p>
    <div class="grafico" (mouseleave)="indice.set(null)">
      @for (m of eixo(); track m) {
        <span class="marca" [style.bottom.%]="(100 * m) / topo()" aria-hidden="true">
          <span>{{ m }}</span>
        </span>
      }
      <div class="area">
        @for (c of itens(); track c.nome) {
          <button
            type="button"
            [class.ativa]="indice() === $index"
            [attr.aria-label]="
              c.nome + ': ' + c.registradas + ' registradas, ' + c.entregues + ' entregues'
            "
            (mouseenter)="indice.set($index)"
            (focus)="indice.set($index)"
            (blur)="indice.set(null)"
            (click)="indice.set($index)"
          >
            <span class="a" [style.height.%]="(100 * c.registradas) / topo()"></span>
            <span class="b" [style.height.%]="(100 * c.entregues) / topo()"></span>
          </button>
        }
      </div>
    </div>
    <div class="rotulos" aria-hidden="true">
      @for (c of itens(); track c.nome) {
        <span>{{ $index % salto() ? '' : c.curto }}<br />{{ c.ano }}</span>
      }
    </div>
    <details>
      <summary>Ver em tabela</summary>
      <table>
        <thead>
          <tr>
            <th scope="col">{{ porAno() ? 'Ano' : 'Mês' }}</th>
            <th scope="col">Registradas</th>
            <th scope="col">Entregues</th>
          </tr>
        </thead>
        <tbody>
          @for (c of itens(); track c.nome) {
            <tr>
              <th scope="row">{{ c.nome }}</th>
              <td>{{ c.registradas }}</td>
              <td>{{ c.entregues }}</td>
            </tr>
          }
        </tbody>
      </table>
    </details>
  `,
  styles: `
    :host {
      --eixo: 32px;
      display: block;
    }
    .legenda {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 16px;
      margin: 0 0 20px;
      font-size: 0.875rem;
    }
    .periodo {
      flex: 1 1 140px;
      color: var(--cor-texto-secundario);
    }
    @media (max-width: 479px) {
      .periodo {
        flex-basis: 100%;
      }
    }
    i {
      display: inline-block;
      width: 12px;
      height: 12px;
      border-radius: 2px;
    }
    .a {
      background: var(--cor-grafico-1);
    }
    .b {
      background: var(--cor-grafico-2);
    }
    .grafico {
      position: relative;
      height: 180px;
      padding-left: var(--eixo);
    }
    .marca {
      position: absolute;
      right: 0;
      left: var(--eixo);
      border-bottom: 1px solid var(--cor-borda);
    }
    .marca span {
      position: absolute;
      right: 100%;
      bottom: -0.75em;
      padding-right: 8px;
      color: var(--cor-texto-secundario);
      font-size: 0.75rem;
      font-variant-numeric: tabular-nums;
    }
    .area,
    .rotulos {
      display: flex;
    }
    .area {
      position: relative;
      height: 100%;
    }
    button {
      display: flex;
      flex: 1 1 0;
      align-items: flex-end;
      justify-content: center;
      gap: 2px;
      min-width: 0;
      padding: 0;
      border: 0;
      background: none;
      cursor: pointer;
    }
    button.ativa {
      background: color-mix(in srgb, var(--cor-texto) 6%, transparent);
    }
    button span {
      flex: 0 1 20px;
      max-width: 38%;
      border-radius: 4px 4px 0 0;
    }
    .rotulos {
      margin: 4px 0 12px var(--eixo);
      color: var(--cor-texto-secundario);
      font-size: 0.75rem;
      line-height: 1.3;
      text-align: center;
    }
    .rotulos span {
      flex: 1 1 0;
      min-width: 0;
      white-space: nowrap;
    }
    summary {
      min-height: 44px;
      line-height: 44px;
      cursor: pointer;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 0.875rem;
    }
    th,
    td {
      padding: 6px 0;
      border-bottom: 1px solid var(--cor-borda);
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
    th:first-child {
      text-align: left;
    }
    tbody th {
      font-weight: 400;
    }
  `,
})
export class Colunas {
  readonly colunas = input.required<Coluna[]>();
  readonly porAno = input(false);

  protected readonly indice = signal<number | null>(null);
  protected readonly itens = computed(() =>
    this.colunas().map((c, i) => {
      const ano = String(c.inicio.getFullYear());
      if (this.porAno()) return { ...c, nome: ano, curto: ano, ano: '' };
      return {
        ...c,
        nome: nomeLongo.format(c.inicio),
        curto: nomeCurto.format(c.inicio).replace('.', ''),
        // O ano aparece só no começo e na virada.
        ano: i === 0 || c.inicio.getMonth() === 0 ? ano : '',
      };
    }),
  );
  /** Com muitos meses, só um rótulo sim, outro não. */
  protected readonly salto = computed(() => (this.itens().length > 12 ? 3 : 1));
  protected readonly apontada = computed(() => {
    const i = this.indice();
    return i === null ? undefined : this.itens()[i];
  });
  protected readonly valores = computed(
    () =>
      this.apontada() ?? {
        registradas: this.colunas().reduce((s, c) => s + c.registradas, 0),
        entregues: this.colunas().reduce((s, c) => s + c.entregues, 0),
      },
  );
  protected readonly eixo = computed(() =>
    marcas(Math.max(...this.colunas().flatMap((c) => [c.registradas, c.entregues]))),
  );
  protected readonly topo = computed(() => this.eixo().at(-1)!);
}

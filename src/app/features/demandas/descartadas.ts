import { Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ROTULO_STATUS, Status } from '../../core/demanda';
import { Demandas } from '../../core/demandas';
import { Sessao } from '../../core/sessao';
import { Cartao } from '../board/cartao';
import { ordenar } from '../board/filtros';

/** Fora do board: arquivadas (vereador, admin) e canceladas (executivo, admin, vereador associado). */
@Component({
  selector: 'app-descartadas',
  imports: [RouterLink, Cartao],
  template: `
    <h1>Arquivadas e canceladas</h1>
    <p><a routerLink="/board">Voltar ao board</a></p>
    @if (grupos(); as lista) {
      @for (g of lista; track g.status) {
        <h2>{{ rotulo[g.status] }} ({{ g.itens.length }})</h2>
        <div class="lista">
          @for (d of g.itens; track d.id) {
            <app-cartao [demanda]="d" [comLocal]="false" />
          } @empty {
            <p>Nenhuma demanda.</p>
          }
        </div>
      }
    } @else {
      <p>Carregando…</p>
    }
  `,
  styles: `
    h2 {
      margin: 24px 0 8px;
      font-size: 1.125rem;
    }
    .lista {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(272px, 1fr));
      gap: 8px;
    }
    .lista p {
      margin: 0;
      color: var(--cor-texto-secundario);
    }
  `,
})
export class Descartadas {
  private readonly demandas = toSignal(inject(Demandas).descartadas());
  private readonly perfil = inject(Sessao).usuarioAtual()?.perfil;
  protected readonly rotulo = ROTULO_STATUS;

  protected readonly grupos = computed(() => {
    const todas = this.demandas();
    const status: Status[] =
      this.perfil === 'executivo' ? ['cancelada'] : ['arquivada', 'cancelada'];
    return (
      todas &&
      status.map((s) => ({ status: s, itens: ordenar(todas.filter((d) => d.status === s)) }))
    );
  });
}

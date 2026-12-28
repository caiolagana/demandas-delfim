import { DatePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { camposFaltando } from '../../core/demanda';
import { Demandas } from '../../core/demandas';
import { Listas, nomeDe } from '../../core/listas';
import { ChipStatus } from '../../shared/status';

@Component({
  selector: 'app-minhas-demandas',
  imports: [RouterLink, DatePipe, ChipStatus],
  template: `
    <div class="topo">
      <h1>Minhas demandas</h1>
      <a class="botao" routerLink="/demandas/nova">Nova demanda</a>
    </div>
    @if (demandas(); as lista) {
      <ul>
        @for (d of lista; track d.id) {
          <li>
            <a
              [routerLink]="
                d.status === 'rascunho' ? ['/demandas', d.id, 'editar'] : ['/demandas', d.id]
              "
            >
              <span class="linha">
                <strong>{{ nome(listas.tipos(), d.tipoId) || 'Sem tipo' }}</strong>
                <app-status [status]="d.status" />
              </span>
              <span class="descricao">{{ d.descricao || 'Sem descrição' }}</span>
              <span class="rodape">
                {{ nome(listas.bairros(), d.bairroId) || 'Sem bairro' }} ·
                {{ d.criadoEm.toDate() | date: 'dd/MM/yyyy' }}
              </span>
              @if (d.status === 'rascunho' && faltando(d).length) {
                <span class="rodape">Falta: {{ faltando(d).join(', ') }}</span>
              }
            </a>
          </li>
        } @empty {
          <li class="vazio">Você ainda não criou nenhuma demanda.</li>
        }
      </ul>
    } @else {
      <p>Carregando…</p>
    }
  `,
  styles: `
    :host {
      display: block;
      max-width: 720px;
    }
    .topo,
    .linha {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    ul {
      display: grid;
      gap: 8px;
      margin: 24px 0 0;
      padding: 0;
      list-style: none;
    }
    li a {
      display: grid;
      gap: 4px;
      padding: 16px;
      border: 1px solid var(--cor-borda);
      border-radius: var(--raio);
      background: var(--cor-superficie);
      color: var(--cor-texto);
      text-decoration: none;
    }
    li a:hover {
      border-color: var(--cor-texto-secundario);
    }
    .descricao {
      display: -webkit-box;
      overflow: hidden;
      overflow-wrap: anywhere;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
    }
    .rodape,
    .vazio {
      color: var(--cor-texto-secundario);
      font-size: 0.875rem;
    }
  `,
})
export class MinhasDemandas {
  protected readonly demandas = toSignal(inject(Demandas).minhas());
  protected readonly listas = inject(Listas);
  protected readonly nome = nomeDe;
  protected readonly faltando = camposFaltando;
}

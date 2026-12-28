import { Component, computed, inject, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { map, switchMap } from 'rxjs';
import { Demanda, ROTULO_STATUS } from '../../core/demanda';
import { Demandas } from '../../core/demandas';
import { ItemLista, Listas, nomeDe } from '../../core/listas';
import { Sessao } from '../../core/sessao';
import { Barra, Barras } from './barras';
import { Colunas } from './colunas';
import { Contagem, calcular, emDias, inicioDoPeriodo } from './indicadores';

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, Barras, Colunas],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard {
  private readonly demandas = inject(Demandas);
  private readonly listas = inject(Listas);
  private readonly eu = (() => {
    const e = inject(Sessao).estado();
    return e.tipo === 'ativo' ? { uid: e.conta.uid, perfil: e.usuario.perfil } : null;
  })();

  protected readonly rotulo = ROTULO_STATUS;
  protected readonly emDias = emDias;
  protected readonly vereador = this.eu?.perfil === 'vereador';
  /** Quem não vê todas de um tipo não recebe o total, que sairia errado. */
  protected readonly verArquivadas = this.eu?.perfil !== 'executivo';
  protected readonly verCanceladas = this.eu?.perfil !== 'vereador';

  /** Meses, contando o atual. 0: tudo. */
  protected readonly meses = signal(12);
  protected readonly soMinhas = signal(false);

  private readonly descartadas = toSignal(this.demandas.descartadas());
  /** O início vem junto dos dados, para nunca combinar um período novo com dados do anterior. */
  private readonly board = toSignal(
    toObservable(this.meses).pipe(
      map((m) => inicioDoPeriodo(m)),
      switchMap((desde) => this.demandas.board(desde).pipe(map((itens) => ({ desde, itens })))),
    ),
  );

  protected readonly dados = computed(() => {
    const [board, descartadas] = [this.board(), this.descartadas()];
    if (!board || !descartadas) return undefined;
    const todas = [...board.itens, ...descartadas];
    return calcular(
      this.soMinhas() ? todas.filter((d) => d.vereadorId === this.eu?.uid) : todas,
      board.desde,
    );
  });

  protected readonly tipos = computed(() => barras(this.dados()?.porTipo, this.listas.tipos()));
  protected readonly bairros = computed(() =>
    barras(this.dados()?.porBairro, this.listas.bairros()),
  );
  protected readonly etapas = computed<Barra[]>(() =>
    (this.dados()?.etapas ?? []).map((e) => ({
      nome: ROTULO_STATUS[e.status],
      valor: e.media ?? 0,
      texto: emDias(e.media),
      detalhe: e.total === 1 ? '1 demanda' : `${e.total} demandas`,
    })),
  );

  protected tipo(d: Demanda): string {
    return nomeDe(this.listas.tipos(), d.tipoId);
  }
  protected bairro(d: Demanda): string {
    return nomeDe(this.listas.bairros(), d.bairroId);
  }
  protected idade(d: Demanda): string {
    return emDias(d.registradaEm ? (Date.now() - d.registradaEm.toMillis()) / 86_400_000 : null);
  }
}

function barras(contagens: Contagem[] = [], lista?: ItemLista[]): Barra[] {
  return contagens.map((c) => ({ nome: nomeDe(lista, c.id), valor: c.total }));
}

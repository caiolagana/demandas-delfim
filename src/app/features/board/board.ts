import { BreakpointObserver } from '@angular/cdk/layout';
import { CdkDrag, CdkDragDrop, CdkDropList, CdkDropListGroup } from '@angular/cdk/drag-drop';
import { CdkScrollable } from '@angular/cdk/scrolling';
import { Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { map, switchMap } from 'rxjs';
import { Demanda, ROTULO_STATUS, Status } from '../../core/demanda';
import { Demandas } from '../../core/demandas';
import { Transicao, COLUNAS, transicoesDe } from '../../core/fluxo';
import { Listas } from '../../core/listas';
import { Sessao } from '../../core/sessao';
import { Mapa, Ponto } from '../../shared/mapa';
import { Mover } from '../../shared/mover';
import { Cartao } from './cartao';
import { Filtros, SEM_FILTROS, filtrar, ordenar } from './filtros';

/** Colunas por status. No celular, uma por vez; no desktop, com arrastar e soltar. */
@Component({
  selector: 'app-board',
  imports: [RouterLink, CdkDrag, CdkDropList, CdkDropListGroup, CdkScrollable, Cartao, Mapa, Mover],
  templateUrl: './board.html',
  styleUrl: './board.scss',
})
export class Board {
  private readonly demandas = inject(Demandas);
  private readonly sessao = inject(Sessao);
  protected readonly listas = inject(Listas);
  private readonly mover = viewChild.required(Mover);
  private readonly janelaMapa = viewChild.required<ElementRef<HTMLDialogElement>>('janelaMapa');

  protected readonly rotulo = ROTULO_STATUS;
  protected readonly celular = toSignal(
    inject(BreakpointObserver)
      .observe('(max-width: 767px)')
      .pipe(map((r) => r.matches)),
    { initialValue: false },
  );

  // ---------- dados e filtros

  /** Alcance, em dias, das entregues. 0: todas. */
  protected readonly periodo = signal(90);
  protected readonly filtros = signal<Filtros>(SEM_FILTROS);
  protected readonly filtrando = computed(() => Object.values(this.filtros()).some(Boolean));

  private readonly todas = toSignal(
    toObservable(this.periodo).pipe(
      switchMap((dias) => this.demandas.board(new Date(dias ? Date.now() - dias * 86_400_000 : 0))),
    ),
  );
  protected readonly carregando = computed(() => !this.todas());

  protected readonly colunas = computed(() => {
    const demandas = ordenar(filtrar(this.todas() ?? [], this.filtros()));
    return COLUNAS.map((status) => ({
      status,
      itens: demandas.filter((d) => d.status === status),
    }));
  });

  protected mudarFiltro(campo: keyof Filtros, valor: string): void {
    this.filtros.update((f) => ({ ...f, [campo]: valor }));
  }
  protected limpar(): void {
    this.filtros.set(SEM_FILTROS);
  }

  // ---------- colunas

  /** Aba aberta no celular. */
  protected readonly aba = signal<Status>('preparacao');
  /** O cidadão encontra as dele em "Minhas demandas". */
  protected readonly verDescartadas = computed(
    () => this.sessao.usuarioAtual()?.perfil !== 'cidadao',
  );

  protected readonly visiveis = computed(() =>
    this.celular() ? this.colunas().filter((c) => c.status === this.aba()) : this.colunas(),
  );

  // ---------- movimentação

  protected readonly arrastada = signal<Demanda | null>(null);

  protected acoes(d: Demanda): Transicao[] {
    const e = this.sessao.estado();
    return e.tipo === 'ativo' ? transicoesDe(d, e.conta.uid, e.usuario.perfil) : [];
  }
  private transicao(d: Demanda, para: Status): Transicao | undefined {
    return this.acoes(d).find((t) => t.para === para);
  }
  protected aceita(d: Demanda | null, para: Status): boolean {
    return !!d && !!this.transicao(d, para);
  }
  /** O CDK chama sem `this`. */
  protected readonly podeEntrar = (drag: CdkDrag<Demanda>, lista: CdkDropList<Status>) =>
    this.aceita(drag.data, lista.data);

  protected soltar(e: CdkDragDrop<Status, Status, Demanda>): void {
    // O CDK considera a última coluna permitida por onde o cartão passou, mesmo se solto fora dela.
    if (!e.isPointerOverContainer) return;
    const t = this.transicao(e.item.data, e.container.data);
    // O cartão volta ao lugar: só muda de coluna depois da confirmação na janela.
    if (t) this.abrirMover(e.item.data, t);
  }
  protected abrirMover(d: Demanda, t: Transicao): void {
    this.mover().abrir(d, t);
  }

  // ---------- mapa

  protected readonly local = signal<Ponto | null>(null);
  protected verLocal(d: Demanda): void {
    this.local.set(d.localizacao);
    this.janelaMapa().nativeElement.showModal();
  }
}

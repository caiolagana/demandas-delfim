import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { Demanda } from '../core/demanda';
import { Demandas } from '../core/demandas';
import { Transicao } from '../core/fluxo';
import { Listas, nomeDe } from '../core/listas';
import { Confirmar } from './confirmar';
import { Acao } from './formulario';

const TIPO_OUTRO = 'outro';

const EXPLICACAO: Partial<Record<Demanda['status'], string>> = {
  enviada: 'Depois do envio, a demanda não pode mais ser editada nem excluída.',
  execucao: 'A data de início será a de agora. O tipo não poderá mais ser alterado.',
  entregue: 'Isto encerra a demanda. Não é possível desfazer.',
  arquivada: 'Isto descarta a demanda antes do envio. Não é possível desfazer.',
  cancelada: 'Isto encerra a demanda. Não é possível desfazer.',
};

/**
 * Janela para mover uma demanda ou corrigir o tipo. Pede o motivo ao arquivar e cancelar,
 * e mostra o tipo ao receber.
 */
@Component({
  selector: 'app-mover',
  imports: [Confirmar],
  template: `
    <app-confirmar
      [titulo]="titulo()"
      [acao]="transicao()?.acao ?? 'Salvar'"
      [pronto]="pronto()"
      [manterAberta]="true"
      (confirmado)="confirmar()"
    >
      @if (demanda(); as d) {
        <p class="resumo">{{ d.protocolo }} {{ d.descricao }}</p>
        @if (explicacao(); as texto) {
          <p>{{ texto }}</p>
        }
        @if (pedeTipo()) {
          <label class="campo">
            Tipo
            <select #tipo [value]="tipoId()" (change)="tipoId.set(tipo.value)">
              @for (t of tipos(); track t.id) {
                <option [value]="t.id" [selected]="t.id === tipoId()">{{ t.nome }}</option>
              }
            </select>
          </label>
          @if (tipoId() === outro && tipos().length > 1) {
            <p>O tipo está como "{{ nomeOutro() }}". Se algum outro servir, escolha agora.</p>
          }
        }
        @if (transicao()?.motivo) {
          <label class="campo">
            Motivo (visível a quem vê a demanda)
            <textarea
              #texto
              maxlength="500"
              [value]="motivo()"
              (input)="motivo.set(texto.value)"
            ></textarea>
          </label>
        }
        @if (acao.erro(); as erro) {
          <p class="erro" role="alert">{{ erro }}</p>
        }
      }
    </app-confirmar>
  `,
  styles: `
    .resumo {
      display: -webkit-box;
      overflow: hidden;
      overflow-wrap: anywhere;
      color: var(--cor-texto-secundario);
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
    }
  `,
})
export class Mover {
  private readonly demandas = inject(Demandas);
  private readonly listas = inject(Listas);
  private readonly janela = viewChild.required(Confirmar);

  protected readonly outro = TIPO_OUTRO;
  protected readonly demanda = signal<Demanda | null>(null);
  /** null: só mudar o tipo. */
  protected readonly transicao = signal<Transicao | null>(null);
  protected readonly motivo = signal('');
  protected readonly tipoId = signal('');
  protected readonly acao = new Acao();

  protected readonly titulo = computed(() => {
    const t = this.transicao();
    return t ? `${t.acao}?` : 'Mudar o tipo';
  });
  protected readonly explicacao = computed(() => {
    const t = this.transicao();
    return t && EXPLICACAO[t.para];
  });
  protected readonly pedeTipo = computed(
    () => !this.transicao() || this.transicao()?.para === 'recebida',
  );
  protected readonly tipos = computed(() =>
    (this.listas.tipos() ?? []).filter((t) => t.ativo || t.id === this.demanda()?.tipoId),
  );
  protected readonly nomeOutro = computed(() => nomeDe(this.tipos(), TIPO_OUTRO));
  protected readonly pronto = computed(
    () => !this.acao.ocupada() && (!this.transicao()?.motivo || !!this.motivo().trim()),
  );

  abrir(d: Demanda, t: Transicao | null): void {
    this.demanda.set(d);
    this.transicao.set(t);
    this.motivo.set('');
    this.tipoId.set(d.tipoId ?? '');
    this.acao.erro.set(null);
    this.janela().abrir();
  }

  protected async confirmar(): Promise<void> {
    const d = this.demanda();
    if (!d) return;
    const t = this.transicao();
    const tipoId = this.pedeTipo() && this.tipoId() !== d.tipoId ? this.tipoId() : undefined;
    const ok = await this.acao.executar(async () => {
      if (t) await this.demandas.mover(d.id, t, { motivo: this.motivo(), tipoId });
      else if (tipoId) await this.demandas.mudarTipo(d.id, tipoId);
    });
    if (ok) this.janela().fechar();
  }
}

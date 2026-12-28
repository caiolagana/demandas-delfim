import { Injectable, computed, inject } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Firestore } from '@angular/fire/firestore';
import { addDoc, collection, doc, onSnapshot, updateDoc, writeBatch } from 'firebase/firestore';
import { Observable, of, switchMap } from 'rxjs';
import { Sessao } from './sessao';

export interface ItemLista {
  id: string;
  nome: string;
  ativo: boolean;
  /**
   * Só os tipos são ordenados à mão. Nos bairros vale apenas para ORDEM_FINAL, e vereadores
   * não têm: ficam em ordem alfabética.
   */
  ordem?: number;
}

/** Itens que ficam sempre no fim, como "Outro". */
export const ORDEM_FINAL = 9999;

/** Tipos, bairros e vereadores, inclusive os inativos, que demandas antigas ainda citam. */
@Injectable({ providedIn: 'root' })
export class Listas {
  private readonly firestore = inject(Firestore);
  private readonly sessao = inject(Sessao);
  private readonly uid$ = toObservable(
    computed(() => {
      const e = this.sessao.estado();
      return e.tipo === 'ativo' ? e.conta.uid : null;
    }),
  );

  readonly tipos = this.lista('tipos');
  readonly bairros = this.lista('bairros');
  readonly vereadores = this.lista('vereadores');

  /** Acrescenta ao fim da lista, antes dos itens de ORDEM_FINAL. */
  async criar(colecao: 'tipos' | 'bairros', nome: string): Promise<void> {
    const ordens = (this[colecao]() ?? []).map((i) => i.ordem ?? 0).filter((o) => o < ORDEM_FINAL);
    await addDoc(collection(this.firestore, colecao), {
      nome: nome.trim(),
      ordem: Math.max(0, ...ordens) + 1,
      ativo: true,
    });
  }

  async alterar(
    colecao: 'tipos' | 'bairros',
    id: string,
    dados: Partial<Pick<ItemLista, 'nome' | 'ativo'>>,
  ): Promise<void> {
    await updateDoc(doc(this.firestore, colecao, id), dados);
  }

  /** Grava a nova ordem dos tipos, mexendo só nos que mudaram de lugar. */
  async reordenar(ids: string[]): Promise<void> {
    const lote = writeBatch(this.firestore);
    ids.forEach((id, i) => {
      const atual = this.tipos()?.find((t) => t.id === id);
      if (atual?.ordem !== i + 1) lote.update(doc(this.firestore, 'tipos', id), { ordem: i + 1 });
    });
    await lote.commit();
  }

  /** `undefined` enquanto carrega. */
  private lista(nome: string) {
    const peso = (i: ItemLista) =>
      nome === 'tipos' ? (i.ordem ?? 0) : i.ordem === ORDEM_FINAL ? 1 : 0;
    return toSignal(
      this.uid$.pipe(
        switchMap((uid) =>
          uid
            ? new Observable<ItemLista[]>((o) =>
                onSnapshot(
                  collection(this.firestore, nome),
                  (s) =>
                    o.next(
                      s.docs
                        .map((d) => ({ id: d.id, ...d.data() }) as ItemLista)
                        .sort((a, b) => peso(a) - peso(b) || a.nome.localeCompare(b.nome, 'pt-BR')),
                    ),
                  (e) => console.error(`[listas] ${nome}`, e),
                ),
              )
            : of(undefined),
        ),
      ),
    );
  }
}

export function nomeDe(lista: ItemLista[] | undefined, id: string | null): string {
  return lista?.find((i) => i.id === id)?.nome ?? '';
}

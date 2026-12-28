import { Injectable, computed, inject } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Firestore } from '@angular/fire/firestore';
import { collection, onSnapshot } from 'firebase/firestore';
import { Observable, of, switchMap } from 'rxjs';
import { Sessao } from './sessao';

export interface ItemLista {
  id: string;
  nome: string;
  ativo: boolean;
  /** Vereadores não têm ordem: ficam em ordem alfabética. */
  ordem?: number;
}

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

  /** `undefined` enquanto carrega. */
  private lista(nome: string) {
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
                        .sort(
                          (a, b) =>
                            (a.ordem ?? 0) - (b.ordem ?? 0) ||
                            a.nome.localeCompare(b.nome, 'pt-BR'),
                        ),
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

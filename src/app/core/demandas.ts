import { Injectable, inject } from '@angular/core';
import { Firestore } from '@angular/fire/firestore';
import { Storage } from '@angular/fire/storage';
import {
  FirestoreError,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  QueryConstraint,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { deleteObject, getBlob, ref, uploadBytes } from 'firebase/storage';
import { Observable, combineLatest, map } from 'rxjs';
import { Conta } from './conta';
import { Conteudo, Demanda, Evento, Foto } from './demanda';
import { ErroApp } from './erros';
import { Transicao } from './fluxo';
import { Sessao } from './sessao';

const ESTIMADO = { serverTimestamps: 'estimate' } as const;

/** Leitura e gravação de demandas. Quem pode o quê é decidido em firestore.rules. */
@Injectable({ providedIn: 'root' })
export class Demandas {
  private readonly firestore = inject(Firestore);
  private readonly storage = inject(Storage);
  private readonly sessao = inject(Sessao);
  private readonly conta = inject(Conta);

  minhas(): Observable<Demanda[]> {
    return this.lista(where('autorId', '==', this.eu().uid), orderBy('atualizadoEm', 'desc'));
  }

  /**
   * Tudo o que o usuário pode ver no board. As encerradas vêm a partir de `desde`. São várias
   * consultas porque as regras recusam qualquer uma que possa trazer algo proibido.
   */
  board(desde: Date): Observable<Demanda[]> {
    const { uid, usuario } = this.eu();
    const { perfil } = usuario;
    const status = (s: string) => where('status', '==', s);
    const minhas = where('autorId', '==', uid);
    const consultas = [
      this.lista(where('status', 'in', ['preparacao', 'enviada', 'recebida', 'execucao'])),
      this.lista(status('entregue'), where('entregueEm', '>=', desde)),
    ];
    if (perfil !== 'executivo') consultas.push(this.lista(status('rascunho'), minhas));
    if (perfil === 'vereador' || perfil === 'admin') {
      consultas.push(this.lista(status('arquivada'), where('arquivadaEm', '>=', desde)));
    } else if (perfil === 'cidadao') {
      consultas.push(this.lista(status('arquivada'), minhas));
    }
    if (perfil === 'executivo' || perfil === 'admin') {
      consultas.push(this.lista(status('cancelada'), where('canceladaEm', '>=', desde)));
    } else {
      consultas.push(this.lista(status('cancelada'), minhas));
    }
    if (perfil === 'vereador') {
      consultas.push(this.lista(status('cancelada'), where('vereadorId', '==', uid)));
    }
    // Uma demanda pode vir em mais de uma consulta.
    return combineLatest(consultas).pipe(
      map((listas) => [...new Map(listas.flat().map((d) => [d.id, d])).values()]),
    );
  }

  historico(id: string): Observable<Evento[]> {
    return new Observable((o) =>
      onSnapshot(
        query(collection(this.ref(id), 'historico'), orderBy('em', 'desc')),
        (s) => o.next(s.docs.map((d) => ({ id: d.id, ...d.data() }) as Evento)),
        (e) => {
          console.warn('[historico]', e);
          o.next([]);
        },
      ),
    );
  }

  /** Emite null se a demanda não existe ou o usuário não pode vê-la. */
  observar(id: string): Observable<Demanda | null> {
    return new Observable((o) =>
      onSnapshot(
        this.ref(id),
        { includeMetadataChanges: true },
        (s) => {
          if (!s.exists() && s.metadata.fromCache && navigator.onLine) return;
          o.next(s.exists() ? ({ id, ...s.data(ESTIMADO) } as Demanda) : null);
        },
        (e: FirestoreError) => (e.code === 'permission-denied' ? o.next(null) : o.error(e)),
      ),
    );
  }

  async ler(id: string): Promise<Demanda | null> {
    const s = await getDoc(this.ref(id));
    return s.exists() ? ({ id, ...s.data(ESTIMADO) } as Demanda) : null;
  }

  /** A promessa só termina quando o servidor confirma; sem conexão, a gravação fica na fila. */
  criar(id: string, conteudo: Conteudo): Promise<void> {
    const { uid, usuario } = this.eu();
    return setDoc(this.ref(id), {
      ...conteudo,
      fotos: [],
      status: 'rascunho',
      autorId: uid,
      autorNome: usuario.nome,
      autorPerfil: usuario.perfil,
      criadoEm: serverTimestamp(),
      ...this.carimbo(),
    });
  }

  salvar(id: string, dados: Partial<Conteudo> & { fotos?: Foto[] }): Promise<void> {
    return updateDoc(this.ref(id), { ...dados, ...this.carimbo() });
  }

  /** Rascunho -> Em preparação. */
  async registrar(id: string, conteudo: Conteudo): Promise<void> {
    if (!navigator.onLine) throw new ErroApp('app/sem-conexao');
    if (!(await this.conta.emailVerificado())) throw new ErroApp('app/email-nao-verificado');
    await updateDoc(this.ref(id), {
      ...conteudo,
      status: 'preparacao',
      registradaEm: serverTimestamp(),
      ...this.carimbo(),
    });
  }

  async mover(
    id: string,
    t: Transicao,
    extra: { motivo?: string; tipoId?: string } = {},
  ): Promise<void> {
    if (!navigator.onLine) throw new ErroApp('app/sem-conexao');
    await updateDoc(this.ref(id), {
      status: t.para,
      [t.data]: serverTimestamp(),
      ...(t.motivo && { [t.motivo]: extra.motivo?.trim() }),
      ...(extra.tipoId && { tipoId: extra.tipoId }),
      ...this.carimbo(),
    });
  }

  async mudarTipo(id: string, tipoId: string): Promise<void> {
    if (!navigator.onLine) throw new ErroApp('app/sem-conexao');
    await updateDoc(this.ref(id), { tipoId, ...this.carimbo() });
  }

  async excluir(d: Demanda): Promise<void> {
    if (!navigator.onLine) throw new ErroApp('app/sem-conexao');
    // As fotos primeiro: sem a demanda, as regras não deixariam mais apagá-las.
    await Promise.all(d.fotos.map((f) => this.apagarArquivo(f)));
    await deleteDoc(this.ref(d.id));
  }

  async enviarFoto(
    id: string,
    imagem: { blob: Blob; largura: number; altura: number },
  ): Promise<Foto> {
    if (!navigator.onLine) throw new ErroApp('app/sem-conexao');
    const caminho = `demandas/${id}/${crypto.randomUUID()}.jpg`;
    await uploadBytes(ref(this.storage, caminho), imagem.blob, { contentType: 'image/jpeg' });
    return { caminho, largura: imagem.largura, altura: imagem.altura };
  }

  async apagarArquivo(f: Foto): Promise<void> {
    try {
      await deleteObject(ref(this.storage, f.caminho));
    } catch (e) {
      if ((e as { code?: string }).code !== 'storage/object-not-found') throw e;
    }
  }

  baixarFoto(caminho: string): Promise<Blob> {
    return getBlob(ref(this.storage, caminho));
  }

  private lista(...filtros: QueryConstraint[]): Observable<Demanda[]> {
    return new Observable((o) =>
      onSnapshot(
        query(collection(this.firestore, 'demandas'), ...filtros),
        (s) => o.next(s.docs.map((d) => ({ id: d.id, ...d.data(ESTIMADO) }) as Demanda)),
        (e) => o.error(e),
      ),
    );
  }

  private ref(id: string) {
    return doc(this.firestore, 'demandas', id);
  }

  private carimbo() {
    return { atualizadoEm: serverTimestamp(), atualizadoPor: this.eu().uid };
  }

  private eu() {
    const e = this.sessao.estado();
    if (e.tipo !== 'ativo') throw new Error('Nenhum usuário ativo.');
    return { uid: e.conta.uid, usuario: e.usuario };
  }
}

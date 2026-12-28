import { Injectable, inject } from '@angular/core';
import { Firestore } from '@angular/fire/firestore';
import { collection, doc, onSnapshot, orderBy, query, updateDoc } from 'firebase/firestore';
import { Observable } from 'rxjs';
import { Usuario } from './usuario';

export type UsuarioComId = Usuario & { id: string };

/** Gestão de usuários, só para admin. */
@Injectable({ providedIn: 'root' })
export class Usuarios {
  private readonly firestore = inject(Firestore);

  todos(): Observable<UsuarioComId[]> {
    return new Observable((o) =>
      onSnapshot(
        query(collection(this.firestore, 'usuarios'), orderBy('nome')),
        (s) => o.next(s.docs.map((d) => ({ id: d.id, ...d.data() }) as UsuarioComId)),
        (e) => o.error(e),
      ),
    );
  }

  /** Mudar para vereador, ou deixar de ser, atualiza a lista pública pelas Cloud Functions. */
  async alterar(id: string, dados: Partial<Pick<Usuario, 'perfil' | 'ativo'>>): Promise<void> {
    await updateDoc(doc(this.firestore, 'usuarios', id), dados);
  }
}

import { Injectable, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Auth } from '@angular/fire/auth';
import { Firestore } from '@angular/fire/firestore';
import { User, onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { Observable, map, of, startWith, switchMap } from 'rxjs';
import { Usuario } from './usuario';

export type EstadoSessao =
  | { tipo: 'carregando' }
  | { tipo: 'visitante' }
  /** Autenticado, mas sem usuarios/{uid}: primeiro acesso com Google ou cadastro interrompido. */
  | { tipo: 'sem-cadastro'; conta: User }
  | { tipo: 'desativado'; conta: User }
  | { tipo: 'ativo'; conta: User; usuario: Usuario };

/** Quem está usando o app. Mudanças de perfil feitas por um admin chegam aqui na hora. */
@Injectable({ providedIn: 'root' })
export class Sessao {
  private readonly auth = inject(Auth);
  private readonly firestore = inject(Firestore);

  readonly estado = toSignal(
    new Observable<User | null>((o) => onAuthStateChanged(this.auth, o)).pipe(
      switchMap((conta) =>
        conta
          ? this.usuario(conta.uid).pipe(
              map((usuario) => this.classificar(conta, usuario)),
              // Sem isto, logo após o login o estado ainda seria "visitante".
              startWith<EstadoSessao>({ tipo: 'carregando' }),
            )
          : of<EstadoSessao>({ tipo: 'visitante' }),
      ),
    ),
    { initialValue: { tipo: 'carregando' } as EstadoSessao },
  );

  readonly usuarioAtual = computed(() => {
    const e = this.estado();
    return e.tipo === 'ativo' ? e.usuario : null;
  });

  private classificar(conta: User, usuario: Usuario | undefined): EstadoSessao {
    if (!usuario) return { tipo: 'sem-cadastro', conta };
    return usuario.ativo ? { tipo: 'ativo', conta, usuario } : { tipo: 'desativado', conta };
  }

  private usuario(uid: string): Observable<Usuario | undefined> {
    return new Observable((o) =>
      onSnapshot(
        doc(this.firestore, 'usuarios', uid),
        { includeMetadataChanges: true },
        (s) => {
          // Ausente só no cache não prova que o cadastro não existe: espera o servidor.
          if (!s.exists() && s.metadata.fromCache) return;
          o.next(s.data({ serverTimestamps: 'estimate' }) as Usuario | undefined);
        },
        (e) => o.error(e),
      ),
    );
  }
}

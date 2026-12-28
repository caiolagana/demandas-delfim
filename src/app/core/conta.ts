import { DOCUMENT, Injectable, inject } from '@angular/core';
import { Auth } from '@angular/fire/auth';
import { Firestore } from '@angular/fire/firestore';
import {
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  clearIndexedDbPersistence,
  doc,
  serverTimestamp,
  setDoc,
  terminate,
  updateDoc,
} from 'firebase/firestore';

export interface DadosPessoais {
  nome: string;
  telefone: string;
}

const soDigitos = (s: string) => s.replace(/\D/g, '');

/** Operações de acesso e cadastro do próprio usuário. */
@Injectable({ providedIn: 'root' })
export class Conta {
  private readonly auth = inject(Auth);
  private readonly firestore = inject(Firestore);
  private readonly document = inject(DOCUMENT);

  async entrar(email: string, senha: string): Promise<void> {
    await signInWithEmailAndPassword(this.auth, email.trim(), senha);
  }

  async entrarComGoogle(): Promise<void> {
    await signInWithPopup(this.auth, new GoogleAuthProvider());
  }

  async cadastrar(dados: DadosPessoais, email: string, senha: string): Promise<void> {
    const { user } = await createUserWithEmailAndPassword(this.auth, email.trim(), senha);
    // A conta já existe: falha neste envio não impede o cadastro, e o perfil permite reenviar.
    await sendEmailVerification(user).catch((e) =>
      console.warn('[conta] verificação não enviada', e),
    );
    await this.completarCadastro(dados);
  }

  /** Cria usuarios/{uid}. As regras só aceitam o perfil "cidadao". */
  async completarCadastro({ nome, telefone }: DadosPessoais): Promise<void> {
    const conta = this.contaAtual();
    await setDoc(doc(this.firestore, 'usuarios', conta.uid), {
      nome: nome.trim(),
      email: conta.email,
      telefone: soDigitos(telefone),
      perfil: 'cidadao',
      ativo: true,
      aceiteTermosEm: serverTimestamp(),
      criadoEm: serverTimestamp(),
    });
  }

  async atualizarDados({ nome, telefone }: DadosPessoais): Promise<void> {
    await updateDoc(doc(this.firestore, 'usuarios', this.contaAtual().uid), {
      nome: nome.trim(),
      telefone: soDigitos(telefone),
    });
  }

  async recuperarSenha(email: string): Promise<void> {
    await sendPasswordResetEmail(this.auth, email.trim());
  }

  async reenviarVerificacao(): Promise<void> {
    await sendEmailVerification(this.contaAtual());
  }

  /**
   * Sai e apaga o cache local, para o próximo usuário do aparelho não encontrar dados.
   * Etapa 2: antes disto, tratar rascunhos ainda não sincronizados (waitForPendingWrites).
   */
  async sair(): Promise<void> {
    await signOut(this.auth);
    try {
      await terminate(this.firestore);
      await clearIndexedDbPersistence(this.firestore);
    } catch (e) {
      console.warn('[conta] cache não apagado (há outra aba aberta?)', e);
    }
    // O Firestore encerrado não pode ser reutilizado: recarrega o app.
    this.document.location.assign('/entrar');
  }

  private contaAtual() {
    const conta = this.auth.currentUser;
    if (!conta) throw new Error('Nenhuma conta autenticada.');
    return conta;
  }
}

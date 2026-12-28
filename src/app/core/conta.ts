import { DOCUMENT, Injectable, inject, signal } from '@angular/core';
import { Auth } from '@angular/fire/auth';
import { Firestore } from '@angular/fire/firestore';
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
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
  waitForPendingWrites,
} from 'firebase/firestore';
import { environment } from '../../environments/environment';
import { ErroApp } from './erros';
import { Notificacoes } from './notificacoes';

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
  private readonly notificacoes = inject(Notificacoes);

  /** Exclusão em curso: o cadastro some antes da conta, e a tela não deve reagir a isso. */
  readonly excluindo = signal(false);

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

  /** O e-mail precisa estar verificado para registrar demandas. Consulta o servidor se preciso. */
  async emailVerificado(): Promise<boolean> {
    const conta = this.contaAtual();
    if (!conta.emailVerified) {
      await conta.reload();
      // O token antigo ainda diz "não verificado", e é ele que as regras do banco leem.
      if (conta.emailVerified) await conta.getIdToken(true);
    }
    return conta.emailVerified;
  }

  /**
   * Sai e apaga o cache local, para o próximo usuário do aparelho não encontrar dados.
   * Se houver rascunho ainda não sincronizado, pergunta antes de descartar.
   */
  async sair(): Promise<void> {
    const enviado = await Promise.race([
      waitForPendingWrites(this.firestore).then(() => true),
      new Promise<boolean>((r) => setTimeout(() => r(false), 3000)),
    ]);
    if (
      !enviado &&
      !this.document.defaultView?.confirm(
        'Há alterações que ainda não foram enviadas, por falta de conexão. Sair mesmo assim e perdê-las?',
      )
    ) {
      return;
    }
    await this.notificacoes.desligar();
    await this.encerrar();
  }

  /** Conta criada com senha, e não só com o Google. */
  temSenha(): boolean {
    return this.contaAtual().providerData.some((p) => p.providerId === 'password');
  }

  /** Confirma a identidade e exclui a conta. O trabalho é feito no servidor. */
  async excluir(senha: string): Promise<void> {
    if (!navigator.onLine) throw new ErroApp('app/sem-conexao');
    const conta = this.contaAtual();
    if (this.temSenha()) {
      await reauthenticateWithCredential(conta, EmailAuthProvider.credential(conta.email!, senha));
    } else {
      await reauthenticateWithPopup(conta, new GoogleAuthProvider());
    }
    // Carregado só aqui: quase ninguém usa.
    const { connectFunctionsEmulator, getFunctions, httpsCallable } =
      await import('firebase/functions');
    const functions = getFunctions(this.auth.app, 'southamerica-east1');
    if (environment.usarEmuladores) connectFunctionsEmulator(functions, '127.0.0.1', 5001);
    this.excluindo.set(true);
    try {
      await httpsCallable(functions, 'excluirConta')();
    } catch (e) {
      this.excluindo.set(false);
      throw e;
    }
    await this.notificacoes.desligar();
    await this.encerrar();
  }

  private async encerrar(): Promise<void> {
    await signOut(this.auth);
    // Libera a ida à tela de entrada, que fecha as consultas abertas antes do banco local.
    this.excluindo.set(false);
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

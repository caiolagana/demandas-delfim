import { DOCUMENT, Injectable, inject, signal } from '@angular/core';
import { FirebaseApp } from '@angular/fire/app';
import { Auth } from '@angular/fire/auth';
import { Firestore } from '@angular/fire/firestore';
import { SwPush } from '@angular/service-worker';
import { deleteDoc, doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { environment } from '../../environments/environment';

export type Situacao =
  /** O navegador não oferece, ou o app está sem a chave de envio. */
  | 'indisponivel'
  /** iPhone e iPad: só com o app na tela inicial. */
  | 'instalar'
  /** A permissão foi negada; só o usuário pode reverter, nas configurações. */
  | 'bloqueadas'
  | 'desligadas'
  | 'ligadas';

const GUARDADO = 'notificacoes';

/** Notificações neste aparelho. Quem recebe o quê é decidido em functions/avisos.js. */
@Injectable({ providedIn: 'root' })
export class Notificacoes {
  private readonly app = inject(FirebaseApp);
  private readonly auth = inject(Auth);
  private readonly firestore = inject(Firestore);
  private readonly push = inject(SwPush);
  private readonly janela = inject(DOCUMENT).defaultView!;

  readonly situacao = signal<Situacao>(this.verificar());

  /** Pede permissão, se preciso, e registra o aparelho. */
  async ligar(): Promise<void> {
    if ((await Notification.requestPermission()) === 'granted') await this.registrar();
    this.situacao.set(this.verificar());
  }

  /** Funciona também sem conexão: cancelada a inscrição, o endereço antigo deixa de valer. */
  async desligar(): Promise<void> {
    const guardado = this.guardado();
    if (!guardado) return;
    this.janela.localStorage.removeItem(GUARDADO);
    try {
      const registro = await this.janela.navigator.serviceWorker.getRegistration();
      await (await registro?.pushManager.getSubscription())?.unsubscribe();
      await Promise.race([
        deleteDoc(this.dispositivo(guardado.uid, guardado.token)),
        new Promise((r) => setTimeout(r, 2000)),
      ]);
    } catch (e) {
      console.warn('[notificacoes]', e);
    }
    this.situacao.set(this.verificar());
  }

  /** O endereço do aparelho pode mudar com o tempo: confere a cada abertura do app. */
  async renovar(): Promise<void> {
    this.situacao.set(this.verificar());
    if (this.situacao() !== 'ligadas' || !navigator.onLine) return;
    await this.registrar().catch((e) => console.warn('[notificacoes]', e));
  }

  private async registrar(): Promise<void> {
    const uid = this.auth.currentUser?.uid;
    if (!uid) return;
    const { getMessaging, getToken } = await import('firebase/messaging');
    const token = await getToken(getMessaging(this.app), {
      vapidKey: environment.chaveNotificacoes,
      // O service worker do Angular mostra os avisos: não é preciso o do Firebase.
      serviceWorkerRegistration: await this.janela.navigator.serviceWorker.ready,
    });
    const antigo = this.guardado();
    if (antigo?.token === token && antigo.uid === uid) return;
    await setDoc(this.dispositivo(uid, token), { criadoEm: serverTimestamp() });
    this.janela.localStorage.setItem(GUARDADO, JSON.stringify({ uid, token }));
    if (antigo?.uid === uid) await deleteDoc(this.dispositivo(uid, antigo.token));
  }

  private verificar(): Situacao {
    if (!environment.chaveNotificacoes) return 'indisponivel';
    const temPush = ['PushManager', 'Notification'].every((api) => api in this.janela);
    if (!temPush) {
      const { userAgent, maxTouchPoints } = this.janela.navigator;
      // O iPad se apresenta como Mac.
      const ios = /iPhone|iPad/.test(userAgent) || (/Mac/.test(userAgent) && maxTouchPoints > 1);
      const instalado = this.janela.matchMedia('(display-mode: standalone)').matches;
      return ios && !instalado ? 'instalar' : 'indisponivel';
    }
    if (!this.push.isEnabled) return 'indisponivel';
    if (Notification.permission === 'denied') return 'bloqueadas';
    const guardado = this.guardado();
    return guardado && guardado.uid === this.auth.currentUser?.uid ? 'ligadas' : 'desligadas';
  }

  private guardado(): { uid: string; token: string } | null {
    return JSON.parse(this.janela.localStorage.getItem(GUARDADO) ?? 'null');
  }

  private dispositivo(uid: string, token: string) {
    return doc(this.firestore, 'usuarios', uid, 'dispositivos', token);
  }
}

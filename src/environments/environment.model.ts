import type { FirebaseOptions } from 'firebase/app';

export interface Environment {
  usarEmuladores: boolean;
  firebase: FirebaseOptions;
  /** Chave de site do reCAPTCHA Enterprise. Sem ela, o App Check fica desligado. */
  chaveAppCheck?: string;
  /** Chave pública de Web Push (VAPID). Sem ela, o app não oferece notificações. */
  chaveNotificacoes?: string;
}

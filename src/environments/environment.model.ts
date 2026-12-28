import type { FirebaseOptions } from 'firebase/app';

export interface Environment {
  usarEmuladores: boolean;
  firebase: FirebaseOptions;
}

import { EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { getApp, initializeApp, provideFirebaseApp } from '@angular/fire/app';
import {
  ReCaptchaEnterpriseProvider,
  initializeAppCheck,
  provideAppCheck,
} from '@angular/fire/app-check';
import { connectAuthEmulator, getAuth, provideAuth } from '@angular/fire/auth';
import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  provideFirestore,
} from '@angular/fire/firestore';
import { connectStorageEmulator, getStorage, provideStorage } from '@angular/fire/storage';
import { environment } from '../../environments/environment';

// As portas são as de firebase.json.
export function provideFirebase(): EnvironmentProviders {
  const { chaveAppCheck } = environment;
  return makeEnvironmentProviders([
    provideFirebaseApp(() => initializeApp(environment.firebase)),
    chaveAppCheck
      ? provideAppCheck(() =>
          initializeAppCheck(getApp(), {
            provider: new ReCaptchaEnterpriseProvider(chaveAppCheck),
            isTokenAutoRefreshEnabled: true,
          }),
        )
      : [],
    provideAuth(() => {
      const auth = getAuth();
      auth.languageCode = 'pt-BR';
      if (environment.usarEmuladores) {
        connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
      }
      return auth;
    }),
    provideFirestore(() => {
      const firestore = initializeFirestore(getApp(), {
        localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
      });
      if (environment.usarEmuladores) {
        connectFirestoreEmulator(firestore, '127.0.0.1', 8080);
      }
      return firestore;
    }),
    provideStorage(() => {
      const storage = getStorage();
      // O padrão é insistir por 10 minutos, tempo demais para quem está sem sinal.
      storage.maxUploadRetryTime = 30_000;
      storage.maxOperationRetryTime = 30_000;
      if (environment.usarEmuladores) {
        connectStorageEmulator(storage, '127.0.0.1', 9199);
      }
      return storage;
    }),
  ]);
}

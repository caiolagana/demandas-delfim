import { Environment } from './environment.model';

// O prefixo "demo-" faz os emuladores nunca acessarem um projeto real.
export const environment: Environment = {
  usarEmuladores: true,
  firebase: {
    projectId: 'demo-gestao-demandas',
    apiKey: 'demo',
    authDomain: 'demo-gestao-demandas.firebaseapp.com',
    storageBucket: 'demo-gestao-demandas.appspot.com',
    appId: 'demo',
  },
};

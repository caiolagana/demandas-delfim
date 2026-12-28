import { Environment } from './environment.model';

// PRODUÇÃO: substituir pela configuração do projeto Firebase real.
// Enquanto o projectId começar com "demo-", `make deploy` se recusa a publicar.
export const environment: Environment = {
  usarEmuladores: false,
  firebase: {
    projectId: 'demo-gestao-demandas',
    apiKey: 'demo',
    authDomain: 'demo-gestao-demandas.firebaseapp.com',
    storageBucket: 'demo-gestao-demandas.appspot.com',
    appId: 'demo',
    messagingSenderId: '0',
  },
  chaveAppCheck: '',
  chaveNotificacoes: '',
};

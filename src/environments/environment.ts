import { Environment } from './environment.model';

// PRODUÇÃO. Estes valores são públicos: quem protege os dados são as Security Rules.
export const environment: Environment = {
  usarEmuladores: false,
  firebase: {
    projectId: 'demandas-delfim',
    apiKey: 'AIzaSyApuYl3-elSCsqJpZChIY88lFHGbXrDeLs',
    authDomain: 'demandas-delfim.firebaseapp.com',
    storageBucket: 'demandas-delfim.firebasestorage.app',
    appId: '1:14013990960:web:0447863a4712de9ccd05f5',
    messagingSenderId: '14013990960',
  },
  chaveAppCheck: '',
  chaveNotificacoes:
    'BCWJQhudgnXUB-tBXy6qulsWheX2A8vqnfMWR0Ml0bhel1KP3c5CNmxm1t_4g8V0R8QTa-7KHSy4Mh6G8L4FgL4',
};

import { Routes } from '@angular/router';
import { Layout } from './layout/layout';

const emConstrucao = () => import('./shared/em-construcao').then((m) => m.EmConstrucao);

export const routes: Routes = [
  {
    path: '',
    component: Layout,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'board' },
      {
        path: 'board',
        title: 'Board',
        loadComponent: emConstrucao,
        data: { titulo: 'Board', etapa: 3 },
      },
      {
        path: 'minhas-demandas',
        title: 'Minhas demandas',
        loadComponent: emConstrucao,
        data: { titulo: 'Minhas demandas', etapa: 2 },
      },
      {
        path: 'demandas/nova',
        title: 'Nova demanda',
        loadComponent: emConstrucao,
        data: { titulo: 'Nova demanda', etapa: 2 },
      },
      {
        path: 'dashboard',
        title: 'Dashboard',
        loadComponent: emConstrucao,
        data: { titulo: 'Dashboard', etapa: 5 },
      },
      {
        path: 'perfil',
        title: 'Perfil',
        loadComponent: emConstrucao,
        data: { titulo: 'Perfil', etapa: 1 },
      },
    ],
  },
  { path: '**', redirectTo: '' },
];

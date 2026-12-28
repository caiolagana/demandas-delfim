import { Routes } from '@angular/router';
import { abrirRascunhoNovo, exigeConta, exigeEstado } from './core/guards';
import { Layout } from './layout/layout';

const emConstrucao = () => import('./shared/em-construcao').then((m) => m.EmConstrucao);
const cadastro = () => import('./features/acesso/cadastro').then((m) => m.Cadastro);

export const routes: Routes = [
  {
    path: '',
    component: Layout,
    canActivate: [exigeConta()],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'board' },
      {
        path: 'board',
        title: 'Board',
        loadComponent: () => import('./features/board/board').then((m) => m.Board),
      },
      {
        path: 'minhas-demandas',
        title: 'Minhas demandas',
        canActivate: [exigeConta('cidadao', 'vereador', 'admin')],
        loadComponent: () => import('./features/demandas/minhas').then((m) => m.MinhasDemandas),
      },
      {
        path: 'demandas/nova',
        canActivate: [exigeConta('cidadao', 'vereador', 'admin'), abrirRascunhoNovo],
        children: [],
      },
      {
        path: 'demandas/:id/editar',
        title: 'Editar demanda',
        canDeactivate: [(tela: { podeSair(): boolean }) => tela.podeSair()],
        canActivate: [exigeConta('cidadao', 'vereador', 'admin')],
        loadComponent: () => import('./features/demandas/editar').then((m) => m.EditarDemanda),
      },
      {
        path: 'demandas/:id',
        title: 'Demanda',
        loadComponent: () => import('./features/demandas/detalhe').then((m) => m.DetalheDemanda),
      },
      {
        path: 'dashboard',
        title: 'Dashboard',
        canActivate: [exigeConta('vereador', 'executivo', 'admin')],
        loadComponent: emConstrucao,
        data: { titulo: 'Dashboard', etapa: 5 },
      },
      {
        path: 'descartadas',
        title: 'Arquivadas e canceladas',
        canActivate: [exigeConta('vereador', 'executivo', 'admin')],
        loadComponent: () => import('./features/demandas/descartadas').then((m) => m.Descartadas),
      },
      {
        path: 'admin',
        title: 'Administração',
        canActivate: [exigeConta('admin')],
        loadComponent: () => import('./features/admin/admin').then((m) => m.Admin),
        children: [
          { path: '', pathMatch: 'full', redirectTo: 'usuarios' },
          {
            path: 'usuarios',
            title: 'Usuários',
            loadComponent: () => import('./features/admin/usuarios').then((m) => m.AdminUsuarios),
          },
          {
            path: 'tipos',
            title: 'Tipos',
            data: { colecao: 'tipos' },
            loadComponent: () => import('./features/admin/lista').then((m) => m.AdminLista),
          },
          {
            path: 'bairros',
            title: 'Bairros',
            data: { colecao: 'bairros' },
            loadComponent: () => import('./features/admin/lista').then((m) => m.AdminLista),
          },
        ],
      },
      {
        path: 'perfil',
        title: 'Perfil',
        loadComponent: () => import('./features/perfil/perfil').then((m) => m.TelaPerfil),
      },
    ],
  },
  {
    path: '',
    loadComponent: () => import('./features/acesso/moldura').then((m) => m.MolduraAcesso),
    children: [
      {
        path: 'entrar',
        title: 'Entrar',
        canActivate: [exigeEstado('visitante')],
        loadComponent: () => import('./features/acesso/entrar').then((m) => m.Entrar),
      },
      {
        path: 'cadastro',
        title: 'Criar conta',
        canActivate: [exigeEstado('visitante')],
        loadComponent: cadastro,
      },
      {
        path: 'completar-cadastro',
        title: 'Completar cadastro',
        canActivate: [exigeEstado('sem-cadastro')],
        loadComponent: cadastro,
      },
      {
        path: 'recuperar-senha',
        title: 'Recuperar senha',
        loadComponent: () =>
          import('./features/acesso/recuperar-senha').then((m) => m.RecuperarSenha),
      },
      {
        path: 'acesso-desativado',
        title: 'Acesso desativado',
        canActivate: [exigeEstado('desativado')],
        loadComponent: () => import('./features/acesso/desativado').then((m) => m.Desativado),
      },
      {
        path: 'privacidade',
        title: 'Termos e privacidade',
        loadComponent: () => import('./features/acesso/privacidade').then((m) => m.Privacidade),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];

import { inject } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { CanActivateFn, RedirectCommand, Router, UrlTree } from '@angular/router';
import { filter, map, take } from 'rxjs';
import { EstadoSessao, Sessao } from './sessao';
import { Perfil } from './usuario';

function quandoPronta(decidir: (e: EstadoSessao, router: Router) => boolean | UrlTree) {
  const router = inject(Router);
  return toObservable(inject(Sessao).estado).pipe(
    filter((e) => e.tipo !== 'carregando'),
    take(1),
    map((e) => decidir(e, router)),
  );
}

/** Onde deve ficar quem não tem conta ativa. */
export function telaDeAcesso(e: EstadoSessao): string {
  if (e.tipo === 'sem-cadastro') return '/completar-cadastro';
  return e.tipo === 'desativado' ? '/acesso-desativado' : '/entrar';
}

/** Exige conta ativa e, se informados, um dos perfis. */
export function exigeConta(...perfis: Perfil[]): CanActivateFn {
  return (_rota, destino) =>
    quandoPronta((e, router) => {
      if (e.tipo === 'ativo') {
        return (
          !perfis.length || perfis.includes(e.usuario.perfil) || router.createUrlTree(['/board'])
        );
      }
      const queryParams = e.tipo === 'visitante' ? { voltar: destino.url } : {};
      return router.createUrlTree([telaDeAcesso(e)], { queryParams });
    });
}

/** Libera a rota só no estado indicado; nos demais, vai para "/", que redireciona ao lugar certo. */
export function exigeEstado(tipo: EstadoSessao['tipo']): CanActivateFn {
  return () => quandoPronta((e, router) => e.tipo === tipo || router.createUrlTree(['/']));
}

/** "Nova demanda" é o editor aberto em um id ainda sem documento. */
export const abrirRascunhoNovo: CanActivateFn = () =>
  new RedirectCommand(inject(Router).createUrlTree(['/demandas', crypto.randomUUID(), 'editar']), {
    state: { nova: true },
  });

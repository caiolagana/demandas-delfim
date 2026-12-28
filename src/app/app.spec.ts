import { WritableSignal, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideServiceWorker } from '@angular/service-worker';
import { of } from 'rxjs';
import { routes } from './app.routes';
import { Conta } from './core/conta';
import { Demandas } from './core/demandas';
import { Listas } from './core/listas';
import { Notificacoes } from './core/notificacoes';
import { EstadoSessao, Sessao } from './core/sessao';
import { Perfil, ROTULO_PERFIL } from './core/usuario';

const ativo = (perfil: Perfil) =>
  ({ tipo: 'ativo', conta: {}, usuario: { nome: 'Ana', perfil } }) as unknown as EstadoSessao;

describe('acesso às rotas', () => {
  let estado: WritableSignal<EstadoSessao>;

  beforeEach(() => {
    estado = signal<EstadoSessao>({ tipo: 'visitante' });
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        provideServiceWorker('', { enabled: false }),
        { provide: Conta, useValue: { excluindo: () => false } },
        { provide: Notificacoes, useValue: { renovar: () => {}, situacao: () => 'indisponivel' } },
        { provide: Demandas, useValue: { ler: async () => null, board: () => of([]) } },
        { provide: Listas, useValue: { tipos: () => [], bairros: () => [], vereadores: () => [] } },
        {
          provide: Sessao,
          useValue: {
            estado,
            usuarioAtual: () => {
              const e = estado();
              return e.tipo === 'ativo' ? e.usuario : null;
            },
          },
        },
      ],
    });
  });

  async function abrir(url: string) {
    const harness = await RouterTestingHarness.create(url);
    await harness.fixture.whenStable();
    return {
      el: harness.fixture.nativeElement as HTMLElement,
      url: TestBed.inject(Router).url,
      harness,
    };
  }

  it('manda o visitante ao login e guarda o destino', async () => {
    expect((await abrir('/perfil')).url).toBe('/entrar?voltar=%2Fperfil');
  });

  it('espera a sessão carregar antes de decidir', async () => {
    estado.set({ tipo: 'carregando' });
    setTimeout(() => estado.set(ativo('cidadao')), 20);
    expect((await abrir('/board')).url).toBe('/board');
  });

  it('leva a conta sem cadastro e a desativada às suas telas', async () => {
    estado.set({ tipo: 'sem-cadastro', conta: { email: 'a@x.com' } } as EstadoSessao);
    const { url, harness } = await abrir('/board');
    expect(url).toBe('/completar-cadastro');
    estado.set({ tipo: 'desativado' } as EstadoSessao);
    await harness.navigateByUrl('/board');
    expect(TestBed.inject(Router).url).toBe('/acesso-desativado');
  });

  it('tira do app quem é desativado durante o uso', async () => {
    estado.set(ativo('cidadao'));
    const { harness } = await abrir('/board');
    estado.set({ tipo: 'desativado' } as EstadoSessao);
    await harness.fixture.whenStable();
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toBe('/acesso-desativado'));
  });

  const menus: Record<Perfil, string[]> = {
    cidadao: ['Board', 'Minhas', 'Nova', 'Perfil'],
    vereador: ['Board', 'Minhas', 'Nova', 'Dashboard', 'Perfil'],
    executivo: ['Board', 'Dashboard', 'Perfil'],
    admin: ['Board', 'Minhas', 'Nova', 'Dashboard', 'Admin', 'Perfil'],
  };
  for (const [perfil, menu] of Object.entries(menus) as [Perfil, string[]][]) {
    it(`mostra ao perfil ${perfil} só o seu menu`, async () => {
      estado.set(ativo(perfil));
      const { el } = await abrir('/');
      expect([...el.querySelectorAll('nav a')].map((a) => a.textContent?.trim())).toEqual(menu);
      expect(el.querySelector('header .perfil')?.textContent).toBe(ROTULO_PERFIL[perfil]);
    });
  }

  const proibidas: [Perfil, string][] = [
    ['cidadao', '/dashboard'],
    ['cidadao', '/admin'],
    ['vereador', '/admin'],
    ['executivo', '/admin'],
    ['executivo', '/demandas/nova'],
    ['executivo', '/minhas-demandas'],
  ];
  for (const [perfil, rota] of proibidas) {
    it(`não deixa o perfil ${perfil} abrir ${rota}`, async () => {
      estado.set(ativo(perfil));
      expect((await abrir(rota)).url).toBe('/board');
    });
  }

  it('abre "Nova" no editor de um id novo', async () => {
    estado.set({ ...ativo('cidadao'), conta: { uid: 'ana' } } as EstadoSessao);
    const { el, url } = await abrir('/demandas/nova');
    expect(url).toMatch(/^\/demandas\/[\w-]{36}\/editar$/);
    expect(el.querySelector('h1')?.textContent).toBe('Nova demanda');
    expect(el.querySelector<HTMLButtonElement>('button[type=submit]')?.disabled).toBe(true);
  });
});

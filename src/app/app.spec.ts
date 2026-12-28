import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideServiceWorker } from '@angular/service-worker';
import { routes } from './app.routes';

describe('navegação', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        provideServiceWorker('', { enabled: false }),
      ],
    });
  });

  it('abre o board por padrão e marca o item do menu', async () => {
    const harness = await RouterTestingHarness.create('/');
    await harness.fixture.whenStable();
    const el = harness.fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent).toBe('Board');
    expect(el.querySelector('[aria-current="page"]')?.textContent).toContain('Board');
  });

  it('leva um endereço desconhecido ao board', async () => {
    const harness = await RouterTestingHarness.create('/nao-existe');
    await harness.fixture.whenStable();
    expect((harness.fixture.nativeElement as HTMLElement).querySelector('h1')?.textContent).toBe(
      'Board',
    );
  });
});

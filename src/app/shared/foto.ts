import { Component, effect, inject, input, signal } from '@angular/core';
import { Demandas } from '../core/demandas';

/** Baixa a foto pelas regras do Storage e a exibe. Clicar abre em tamanho original. */
@Component({
  selector: 'app-foto',
  template: `
    @if (url(); as u) {
      <a [href]="u" target="_blank"><img [src]="u" [alt]="descricao()" /></a>
    } @else {
      <span>{{ falhou() ? 'Foto indisponível' : 'Carregando…' }}</span>
    }
  `,
  styles: `
    :host {
      display: block;
      aspect-ratio: 1;
      overflow: hidden;
      border-radius: var(--raio);
      background: var(--cor-borda);
    }
    img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    a {
      display: block;
      height: 100%;
    }
    span {
      display: grid;
      place-items: center;
      height: 100%;
      color: var(--cor-texto-secundario);
      font-size: 0.875rem;
    }
  `,
})
export class ImagemFoto {
  /** Foto gravada, a baixar... */
  readonly caminho = input<string>();
  /** ...ou escolhida agora, ainda no aparelho. */
  readonly blob = input<Blob>();
  readonly descricao = input('Foto da demanda');
  protected readonly url = signal<string | null>(null);
  protected readonly falhou = signal(false);

  constructor() {
    const demandas = inject(Demandas);
    effect((aoLimpar) => {
      const caminho = this.caminho();
      const local = this.blob();
      let url: string | null = null;
      let ativa = true;
      this.url.set(null);
      this.falhou.set(false);
      const origem = local ? Promise.resolve(local) : caminho && demandas.baixarFoto(caminho);
      if (!origem) return;
      origem.then(
        (blob) => {
          if (!ativa) return;
          url = URL.createObjectURL(blob);
          this.url.set(url);
        },
        (e) => {
          console.warn('[foto]', e);
          if (ativa) this.falhou.set(true);
        },
      );
      aoLimpar(() => {
        ativa = false;
        if (url) URL.revokeObjectURL(url);
      });
    });
  }
}

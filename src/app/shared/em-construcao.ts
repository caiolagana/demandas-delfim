import { Component, input } from '@angular/core';

/** Página provisória. `titulo` e `etapa` vêm do `data` da rota. */
@Component({
  selector: 'app-em-construcao',
  template: `
    <h1>{{ titulo() }}</h1>
    <p>Esta tela será construída na etapa {{ etapa() }}.</p>
  `,
  styles: `
    p {
      color: var(--cor-texto-secundario);
    }
  `,
})
export class EmConstrucao {
  readonly titulo = input.required<string>();
  readonly etapa = input.required<number>();
}

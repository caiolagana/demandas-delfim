import { Component, inject } from '@angular/core';
import { Conta } from '../../core/conta';

@Component({
  selector: 'app-desativado',
  template: `
    <h1>Acesso desativado</h1>
    <p>
      Sua conta foi desativada por um administrador. Procure a prefeitura para mais informações.
    </p>
    <button class="botao" type="button" (click)="conta.sair()">Sair</button>
  `,
})
export class Desativado {
  protected readonly conta = inject(Conta);
}

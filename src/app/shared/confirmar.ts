import { Component, ElementRef, input, output, viewChild } from '@angular/core';

/** Janela de confirmação. Abra com abrir(); o conteúdo projetado aparece no corpo. */
@Component({
  selector: 'app-confirmar',
  template: `
    <dialog #janela aria-labelledby="titulo-confirmar">
      <h2 id="titulo-confirmar">{{ titulo() }}</h2>
      <ng-content />
      <div class="acoes">
        <button class="botao botao-secundario" type="button" (click)="fechar()">Voltar</button>
        <button class="botao" type="button" [disabled]="!pronto()" (click)="confirmar()">
          {{ acao() }}
        </button>
      </div>
    </dialog>
  `,
  styles: `
    dialog {
      width: min(448px, calc(100vw - 32px));
      padding: 24px;
      border: 0;
      border-radius: var(--raio);
      color: var(--cor-texto);
    }
    dialog::backdrop {
      background: rgb(0 0 0 / 50%);
    }
    h2 {
      margin: 0;
      font-size: 1.25rem;
    }
    .acoes {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 24px;
    }
  `,
})
export class Confirmar {
  readonly titulo = input.required<string>();
  readonly acao = input.required<string>();
  /** Libera o botão de confirmação. */
  readonly pronto = input(true);
  /** Se true, quem usa fecha a janela com fechar(), por exemplo depois de gravar. */
  readonly manterAberta = input(false);
  readonly confirmado = output<void>();
  private readonly janela = viewChild.required<ElementRef<HTMLDialogElement>>('janela');

  abrir(): void {
    this.janela().nativeElement.showModal();
  }

  fechar(): void {
    this.janela().nativeElement.close();
  }

  protected confirmar(): void {
    if (!this.manterAberta()) this.fechar();
    this.confirmado.emit();
  }
}

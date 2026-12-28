import { Component, computed, input, signal } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, ValidatorFn, Validators } from '@angular/forms';
import { switchMap } from 'rxjs';
import { mensagemDeErro } from '../core/erros';

export const validarTelefone: ValidatorFn = (c) =>
  !c.value || /^\d{10,11}$/.test(c.value.replace(/\D/g, '')) ? null : { telefone: true };

export const validarNome: ValidatorFn[] = [
  Validators.required,
  Validators.pattern(/\S/),
  Validators.maxLength(100),
];

/** Mensagem de validação de um campo, exibida depois que ele é visitado. */
@Component({
  selector: 'app-erro-campo',
  template: `@if (mensagem(); as m) {
    <p class="erro" role="alert">{{ m }}</p>
  }`,
})
export class ErroCampo {
  readonly controle = input.required<AbstractControl>();
  private readonly evento = toSignal(toObservable(this.controle).pipe(switchMap((c) => c.events)));

  protected readonly mensagem = computed(() => {
    this.evento();
    const { touched, errors } = this.controle();
    if (!touched || !errors) return null;
    if (errors['required'] || errors['pattern']) return 'Preencha este campo.';
    if (errors['email']) return 'E-mail inválido.';
    if (errors['minlength'])
      return `Use ao menos ${errors['minlength'].requiredLength} caracteres.`;
    if (errors['maxlength'])
      return `Use no máximo ${errors['maxlength'].requiredLength} caracteres.`;
    if (errors['telefone']) return 'Informe o telefone com DDD.';
    return 'Valor inválido.';
  });
}

/** Estado de uma ação assíncrona: evita cliques repetidos e guarda a mensagem de erro. */
export class Acao {
  readonly ocupada = signal(false);
  readonly erro = signal<string | null>(null);

  /** Devolve true se a ação terminou sem erro. */
  async executar(acao: () => Promise<void>): Promise<boolean> {
    if (this.ocupada()) return false;
    this.ocupada.set(true);
    this.erro.set(null);
    try {
      await acao();
      return true;
    } catch (e) {
      this.erro.set(mensagemDeErro(e));
      return false;
    } finally {
      this.ocupada.set(false);
    }
  }
}

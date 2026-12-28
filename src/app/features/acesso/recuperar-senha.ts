import { Component, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Conta } from '../../core/conta';
import { Acao, ErroCampo } from '../../shared/formulario';

@Component({
  selector: 'app-recuperar-senha',
  imports: [ReactiveFormsModule, RouterLink, ErroCampo],
  template: `
    <h1>Recuperar senha</h1>
    @if (enviado()) {
      <!-- Mesmo texto exista ou não a conta, para não revelar quem está cadastrado. -->
      <p role="status">
        Se houver uma conta com este e-mail, você receberá um link para criar outra senha. Confira
        também o spam.
      </p>
    } @else {
      <p>Enviaremos um link para você criar outra senha.</p>
      <form [formGroup]="form" (ngSubmit)="enviar()">
        <div>
          <label class="campo">
            E-mail
            <input type="email" formControlName="email" autocomplete="email" />
          </label>
          <app-erro-campo [controle]="form.controls.email" />
        </div>
        @if (acao.erro(); as erro) {
          <p class="erro" role="alert">{{ erro }}</p>
        }
        <button class="botao" type="submit" [disabled]="acao.ocupada()">Enviar link</button>
      </form>
    }
    <p><a routerLink="/entrar">Voltar para entrar</a></p>
  `,
})
export class RecuperarSenha {
  private readonly conta = inject(Conta);
  protected readonly acao = new Acao();
  protected readonly enviado = signal(false);
  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
  });

  protected async enviar(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const ok = await this.acao.executar(async () => {
      try {
        await this.conta.recuperarSenha(this.form.getRawValue().email);
      } catch (e) {
        if ((e as { code?: string }).code !== 'auth/user-not-found') throw e;
      }
    });
    this.enviado.set(ok);
  }
}

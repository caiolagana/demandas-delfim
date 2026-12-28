import { Component, inject, input } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Conta } from '../../core/conta';
import { Acao, ErroCampo } from '../../shared/formulario';

@Component({
  selector: 'app-entrar',
  imports: [ReactiveFormsModule, RouterLink, ErroCampo],
  template: `
    <h1>Entrar</h1>
    <form [formGroup]="form" (ngSubmit)="entrar()">
      <div>
        <label class="campo">
          E-mail
          <input type="email" formControlName="email" autocomplete="email" />
        </label>
        <app-erro-campo [controle]="form.controls.email" />
      </div>
      <div>
        <label class="campo">
          Senha
          <input type="password" formControlName="senha" autocomplete="current-password" />
        </label>
        <app-erro-campo [controle]="form.controls.senha" />
      </div>
      @if (acao.erro(); as erro) {
        <p class="erro" role="alert">{{ erro }}</p>
      }
      <button class="botao" type="submit" [disabled]="acao.ocupada()">Entrar</button>
      <button
        class="botao botao-secundario"
        type="button"
        [disabled]="acao.ocupada()"
        (click)="google()"
      >
        Entrar com Google
      </button>
    </form>
    <p><a routerLink="/recuperar-senha">Esqueci minha senha</a></p>
    <p>Ainda não tem conta? <a routerLink="/cadastro">Cadastre-se</a></p>
  `,
  styles: `
    h1 {
      margin-bottom: 24px;
    }
  `,
})
export class Entrar {
  /** Endereço pedido antes do login (?voltar=). */
  readonly voltar = input<string>();

  private readonly conta = inject(Conta);
  private readonly router = inject(Router);
  protected readonly acao = new Acao();
  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
    senha: ['', Validators.required],
  });

  protected async entrar(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const { email, senha } = this.form.getRawValue();
    if (await this.acao.executar(() => this.conta.entrar(email, senha))) await this.seguir();
  }

  protected async google(): Promise<void> {
    if (await this.acao.executar(() => this.conta.entrarComGoogle())) await this.seguir();
  }

  private seguir() {
    const destino = this.voltar();
    return this.router.navigateByUrl(destino?.startsWith('/') ? destino : '/');
  }
}

import { Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Conta } from '../../core/conta';
import { Sessao } from '../../core/sessao';
import { Acao, ErroCampo, validarNome, validarTelefone } from '../../shared/formulario';
import { MascaraTelefone } from '../../shared/telefone';

/**
 * Cadastro de cidadão. Em /completar-cadastro a conta já existe (Google ou cadastro
 * interrompido), então e-mail e senha não são pedidos.
 */
@Component({
  selector: 'app-cadastro',
  imports: [ReactiveFormsModule, RouterLink, ErroCampo, MascaraTelefone],
  template: `
    <h1>{{ conta ? 'Complete seu cadastro' : 'Criar conta' }}</h1>
    @if (conta) {
      <p>Você entrou como {{ conta.email }}. Faltam só estes dados.</p>
    }
    <form [formGroup]="form" (ngSubmit)="enviar()">
      <div>
        <label class="campo">
          Nome completo
          <input formControlName="nome" autocomplete="name" />
        </label>
        <app-erro-campo [controle]="form.controls.nome" />
      </div>
      <div>
        <label class="campo">
          Telefone com DDD
          <input type="tel" appTelefone formControlName="telefone" autocomplete="tel-national" />
        </label>
        <app-erro-campo [controle]="form.controls.telefone" />
      </div>
      @if (!conta) {
        <div>
          <label class="campo">
            E-mail
            <input type="email" formControlName="email" autocomplete="email" />
          </label>
          <app-erro-campo [controle]="form.controls.email" />
        </div>
        <div>
          <label class="campo">
            Senha (ao menos 8 caracteres)
            <input type="password" formControlName="senha" autocomplete="new-password" />
          </label>
          <app-erro-campo [controle]="form.controls.senha" />
        </div>
      }
      <div>
        <div class="marcar">
          <input type="checkbox" id="termos" formControlName="termos" />
          <span>
            <label for="termos">Li e aceito os termos de uso e a política de privacidade.</label
            >&ngsp;
            <a routerLink="/privacidade" target="_blank">Ler</a>
          </span>
        </div>
        @if (form.controls.termos.touched && form.controls.termos.invalid) {
          <p class="erro" role="alert">É preciso aceitar os termos para continuar.</p>
        }
      </div>
      @if (acao.erro(); as erro) {
        <p class="erro" role="alert">{{ erro }}</p>
      }
      <button class="botao" type="submit" [disabled]="acao.ocupada()">
        {{ conta ? 'Concluir' : 'Criar conta' }}
      </button>
      @if (conta) {
        <button class="botao botao-secundario" type="button" (click)="servico.sair()">Sair</button>
      }
    </form>
    @if (!conta) {
      <p>Já tem conta? <a routerLink="/entrar">Entrar</a></p>
    }
  `,
  styles: `
    form {
      margin-top: 24px;
    }
  `,
})
export class Cadastro {
  protected readonly servico = inject(Conta);
  private readonly router = inject(Router);
  private readonly estado = inject(Sessao).estado();
  protected readonly conta = this.estado.tipo === 'sem-cadastro' ? this.estado.conta : null;
  protected readonly acao = new Acao();

  protected readonly form = inject(NonNullableFormBuilder).group({
    nome: [this.conta?.displayName ?? '', validarNome],
    telefone: ['', [Validators.required, validarTelefone]],
    email: [{ value: '', disabled: !!this.conta }, [Validators.required, Validators.email]],
    senha: [{ value: '', disabled: !!this.conta }, [Validators.required, Validators.minLength(8)]],
    termos: [false, Validators.requiredTrue],
  });

  protected async enviar(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    const { email, senha, ...dados } = this.form.getRawValue();
    const ok = await this.acao.executar(() =>
      this.conta
        ? this.servico.completarCadastro(dados)
        : this.servico.cadastrar(dados, email, senha),
    );
    if (ok) await this.router.navigateByUrl('/');
  }
}

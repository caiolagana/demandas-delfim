import { Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Conta } from '../../core/conta';
import { Sessao } from '../../core/sessao';
import { ROTULO_PERFIL } from '../../core/usuario';
import { Acao, ErroCampo, validarNome, validarTelefone } from '../../shared/formulario';
import { MascaraTelefone, formatarTelefone } from '../../shared/telefone';
import { AvisosNoAparelho } from './avisos-no-aparelho';
import { ExcluirConta } from './excluir-conta';

@Component({
  selector: 'app-perfil',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    ErroCampo,
    MascaraTelefone,
    AvisosNoAparelho,
    ExcluirConta,
  ],
  template: `
    <h1>Perfil</h1>
    @if (ativo(); as s) {
      <p>{{ s.usuario.email }} · {{ rotulo[s.usuario.perfil] }}</p>
      @if (!s.conta.emailVerified) {
        <section class="aviso">
          <p>
            Confirme seu e-mail pelo link que enviamos. Isso será exigido para registrar demandas.
          </p>
          @if (reenviado()) {
            <p class="sucesso" role="status">Link enviado. Confira também o spam.</p>
          } @else {
            <button
              class="botao botao-secundario"
              type="button"
              [disabled]="verificacao.ocupada()"
              (click)="reenviar()"
            >
              Reenviar link
            </button>
          }
          @if (verificacao.erro(); as erro) {
            <p class="erro" role="alert">{{ erro }}</p>
          }
        </section>
      }
    }
    <form [formGroup]="form" (ngSubmit)="salvar()">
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
      @if (acao.erro(); as erro) {
        <p class="erro" role="alert">{{ erro }}</p>
      }
      @if (salvo()) {
        <p class="sucesso" role="status">Dados salvos.</p>
      }
      <button class="botao" type="submit" [disabled]="acao.ocupada()">Salvar</button>
    </form>
    <app-avisos-no-aparelho />
    <app-excluir-conta />
    <p><a routerLink="/privacidade">Termos de uso e privacidade</a></p>
  `,
  styles: `
    :host {
      display: block;
      max-width: 448px;
    }
    .aviso {
      margin-bottom: 24px;
      padding: 16px;
      border-radius: var(--raio);
      background: var(--cor-primaria-suave);
    }
    .aviso p:first-child {
      margin-top: 0;
    }
  `,
})
export class TelaPerfil {
  private readonly conta = inject(Conta);
  private readonly sessao = inject(Sessao);
  protected readonly rotulo = ROTULO_PERFIL;
  protected readonly ativo = computed(() => {
    const e = this.sessao.estado();
    return e.tipo === 'ativo' ? e : null;
  });

  protected readonly acao = new Acao();
  protected readonly verificacao = new Acao();
  protected readonly salvo = signal(false);
  protected readonly reenviado = signal(false);

  protected readonly form = inject(NonNullableFormBuilder).group({
    nome: [this.sessao.usuarioAtual()?.nome ?? '', validarNome],
    telefone: [
      formatarTelefone(this.sessao.usuarioAtual()?.telefone ?? ''),
      [Validators.required, validarTelefone],
    ],
  });

  protected async salvar(): Promise<void> {
    this.salvo.set(false);
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    this.salvo.set(
      await this.acao.executar(() => this.conta.atualizarDados(this.form.getRawValue())),
    );
  }

  protected async reenviar(): Promise<void> {
    this.reenviado.set(await this.verificacao.executar(() => this.conta.reenviarVerificacao()));
  }
}

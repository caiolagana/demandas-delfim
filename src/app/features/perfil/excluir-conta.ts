import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { Conta } from '../../core/conta';
import { Sessao } from '../../core/sessao';
import { Confirmar } from '../../shared/confirmar';
import { Acao } from '../../shared/formulario';

@Component({
  selector: 'app-excluir-conta',
  imports: [Confirmar],
  template: `
    <h2>Excluir conta</h2>
    <button class="botao botao-secundario" type="button" (click)="abrir()">
      Excluir minha conta
    </button>
    <app-confirmar
      titulo="Excluir sua conta?"
      acao="Excluir conta"
      [pronto]="!acao.ocupada() && (!temSenha() || !!senha())"
      [manterAberta]="true"
      (confirmado)="excluir()"
    >
      <p>
        Não é possível desfazer. Seus dados pessoais e rascunhos serão apagados.
        {{
          cidadao()
            ? 'As demandas já registradas continuam no sistema, sem o seu nome.'
            : 'As demandas já registradas continuam no sistema, com o seu nome no que foi feito no exercício do cargo.'
        }}
      </p>
      @if (temSenha()) {
        <label class="campo">
          Sua senha, para confirmar
          <input
            #campo
            type="password"
            autocomplete="current-password"
            [value]="senha()"
            (input)="senha.set(campo.value)"
          />
        </label>
      } @else {
        <p>Ao continuar, o Google vai pedir que você confirme a sua conta.</p>
      }
      @if (acao.ocupada()) {
        <p role="status">Excluindo…</p>
      }
      @if (acao.erro(); as erro) {
        <p class="erro" role="alert">{{ erro }}</p>
      }
    </app-confirmar>
  `,
  styles: `
    h2 {
      margin: 32px 0 12px;
      font-size: 1.125rem;
    }
  `,
})
export class ExcluirConta {
  private readonly conta = inject(Conta);
  private readonly sessao = inject(Sessao);
  private readonly janela = viewChild.required(Confirmar);

  protected readonly acao = new Acao();
  protected readonly senha = signal('');
  protected readonly temSenha = signal(true);
  protected readonly cidadao = computed(() => this.sessao.usuarioAtual()?.perfil === 'cidadao');

  protected abrir(): void {
    this.senha.set('');
    this.acao.erro.set(null);
    this.temSenha.set(this.conta.temSenha());
    this.janela().abrir();
  }

  protected excluir(): void {
    // Se der certo, o app recarrega na tela de entrada.
    this.acao.executar(() => this.conta.excluir(this.senha()));
  }
}

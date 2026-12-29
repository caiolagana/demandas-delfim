import { Component, computed, inject, signal, viewChild } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Sessao } from '../../core/sessao';
import { simplificar } from '../../core/texto';
import { Perfil, ROTULO_PERFIL } from '../../core/usuario';
import { UsuarioComId, Usuarios } from '../../core/usuarios';
import { Confirmar } from '../../shared/confirmar';
import { Acao } from '../../shared/formulario';
import { formatarTelefone } from '../../shared/telefone';

interface Mudanca {
  usuario: UsuarioComId;
  dados: { perfil?: Perfil; ativo?: boolean };
}

@Component({
  selector: 'app-admin-usuarios',
  imports: [Confirmar],
  template: `
    <div class="filtros">
      <label class="campo">
        Buscar
        <input
          #busca
          type="search"
          placeholder="Nome, e-mail ou telefone"
          (input)="texto.set(busca.value)"
        />
      </label>
      <label class="campo">
        Perfil
        <select #filtro (change)="perfil.set(filtro.value)">
          <option value="">Todos</option>
          @for (p of perfis; track p) {
            <option [value]="p">{{ rotulo[p] }}</option>
          }
        </select>
      </label>
    </div>
    @if (todos()) {
      <p class="secundario">{{ visiveis().length }} de {{ todos()!.length }} usuários</p>
      <ul>
        @for (u of visiveis(); track u.id) {
          <li [class.inativo]="!u.ativo">
            <div class="dados">
              <strong>{{ u.nome }}{{ u.ativo ? '' : ' (desativado)' }}</strong>
              <span class="secundario">{{ u.email }} · {{ telefone(u.telefone) }}</span>
            </div>
            @if (u.id === eu) {
              <span class="secundario">{{ rotulo[u.perfil] }} (você)</span>
            } @else {
              <select
                #escolha
                [attr.aria-label]="'Perfil de ' + u.nome"
                [disabled]="acao.ocupada()"
                (change)="pedir(u, { perfil: comoPerfil(escolha.value) }); escolha.value = u.perfil"
              >
                @for (p of perfis; track p) {
                  <option [value]="p" [selected]="p === u.perfil">{{ rotulo[p] }}</option>
                }
              </select>
              <button
                class="botao botao-secundario"
                type="button"
                [attr.aria-label]="(u.ativo ? 'Desativar ' : 'Reativar ') + u.nome"
                [disabled]="acao.ocupada()"
                (click)="pedir(u, { ativo: !u.ativo })"
              >
                {{ u.ativo ? 'Desativar' : 'Reativar' }}
              </button>
            }
          </li>
        }
      </ul>
    } @else {
      <p>Carregando…</p>
    }

    <app-confirmar
      [titulo]="titulo()"
      acao="Confirmar"
      [pronto]="!acao.ocupada()"
      [manterAberta]="true"
      (confirmado)="confirmar()"
    >
      @if (mudanca()) {
        <p>{{ explicacao() }}</p>
        @if (deixaDeAtuar()) {
          <p>
            As demandas associadas a este vereador continuam com ele. As que estão em preparação só
            poderão ser enviadas se o autor ou um admin escolher outro vereador; as criadas pelo
            próprio vereador, só arquivadas.
          </p>
        }
        @if (acao.erro(); as e) {
          <p class="erro" role="alert">{{ e }}</p>
        }
      }
    </app-confirmar>
  `,
  styles: `
    .filtros {
      display: grid;
      grid-template-columns: 2fr 1fr;
      gap: 12px;
    }
    .secundario {
      color: var(--cor-texto-secundario);
      font-size: 0.875rem;
    }
    ul {
      display: grid;
      gap: 8px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    li {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      padding: 12px 16px;
      border: 1px solid var(--cor-borda);
      border-radius: var(--raio);
      background: var(--cor-superficie);
    }
    .dados {
      display: grid;
      flex: 1 1 240px;
      overflow-wrap: anywhere;
    }
    .inativo strong {
      color: var(--cor-texto-secundario);
    }
    li select {
      min-height: 44px;
      padding: 0 8px;
      border: 1px solid var(--cor-texto-secundario);
      border-radius: var(--raio);
      background: var(--cor-superficie);
      color: var(--cor-texto);
      font: inherit;
    }
  `,
})
export class AdminUsuarios {
  private readonly usuarios = inject(Usuarios);
  private readonly janela = viewChild.required(Confirmar);
  protected readonly eu = (() => {
    const e = inject(Sessao).estado();
    return e.tipo === 'ativo' ? e.conta.uid : '';
  })();

  protected readonly rotulo = ROTULO_PERFIL;
  protected readonly telefone = formatarTelefone;
  protected readonly perfis = Object.keys(ROTULO_PERFIL) as Perfil[];
  protected readonly comoPerfil = (valor: string) => valor as Perfil;

  protected readonly texto = signal('');
  protected readonly perfil = signal('');
  protected readonly todos = toSignal(this.usuarios.todos());
  protected readonly visiveis = computed(() => {
    const texto = simplificar(this.texto());
    return (this.todos() ?? []).filter(
      (u) =>
        (!this.perfil() || u.perfil === this.perfil()) &&
        simplificar(`${u.nome} ${u.email} ${u.telefone} ${formatarTelefone(u.telefone)}`).includes(
          texto,
        ),
    );
  });

  // ---------- mudança de perfil ou acesso

  protected readonly acao = new Acao();
  protected readonly mudanca = signal<Mudanca | null>(null);
  protected readonly deixaDeAtuar = computed(() => {
    const m = this.mudanca();
    return m?.usuario.perfil === 'vereador' && m.usuario.ativo && m.dados.ativo !== true;
  });

  protected readonly titulo = computed(() => {
    const m = this.mudanca();
    if (!m) return '';
    if (m.dados.perfil) return `Mudar ${m.usuario.nome} para ${ROTULO_PERFIL[m.dados.perfil]}?`;
    return `${m.dados.ativo ? 'Reativar' : 'Desativar'} ${m.usuario.nome}?`;
  });
  protected readonly explicacao = computed(() => {
    const d = this.mudanca()?.dados;
    if (d?.ativo === false)
      return 'A pessoa perde o acesso na hora. As demandas dela continuam no sistema.';
    if (d?.ativo) return 'A pessoa volta a ter acesso com o perfil que tinha.';
    if (d?.perfil === 'admin')
      return 'Administradores podem tudo, inclusive mudar o perfil de outras pessoas.';
    return 'A mudança vale na hora, sem novo login.';
  });

  protected pedir(usuario: UsuarioComId, dados: Mudanca['dados']): void {
    if (dados.perfil === usuario.perfil) return;
    this.acao.erro.set(null);
    this.mudanca.set({ usuario, dados });
    this.janela().abrir();
  }

  protected async confirmar(): Promise<void> {
    const m = this.mudanca();
    if (!m) return;
    const ok = await this.acao.executar(() => this.usuarios.alterar(m.usuario.id, m.dados));
    if (ok) this.janela().fechar();
  }
}

import { Component, computed, inject, input, signal } from '@angular/core';
import { ItemLista, Listas, ORDEM_FINAL } from '../../core/listas';
import { simplificar } from '../../core/texto';
import { Acao } from '../../shared/formulario';

/** Separa os nomes digitados, um por linha, em novos e repetidos. */
export function separarNomes(texto: string, existentes: string[]) {
  const vistos = new Set(existentes.map(simplificar));
  const novos: string[] = [];
  const repetidos: string[] = [];
  for (const linha of texto.split('\n')) {
    const nome = linha.trim().replace(/\s+/g, ' ');
    if (!nome) continue;
    if (vistos.has(simplificar(nome))) repetidos.push(nome);
    else novos.push(nome);
    vistos.add(simplificar(nome));
  }
  return { novos, repetidos };
}

const TAMANHO_MAXIMO = 60;

/** Administra tipos ou bairros, conforme `colecao`, que vem da rota. */
@Component({
  selector: 'app-admin-lista',
  template: `
    <form (submit)="$event.preventDefault(); criar()">
      <label class="campo">
        {{ tipos() ? 'Novo tipo' : 'Novos bairros, um por linha' }}
        @if (tipos()) {
          <input #novo maxlength="60" [value]="texto()" (input)="texto.set(novo.value)" />
        } @else {
          <textarea #novos [value]="texto()" (input)="texto.set(novos.value)"></textarea>
        }
      </label>
      <button class="botao" type="submit" [disabled]="acao.ocupada() || !texto().trim()">
        Adicionar
      </button>
    </form>
    <p class="aviso" role="status">{{ aviso() }}</p>
    @if (acao.erro(); as erro) {
      <p class="erro" role="alert">{{ erro }}</p>
    }

    @if (itens(); as lista) {
      <ul>
        @for (i of lista; track i.id) {
          <li [class.inativo]="!i.ativo">
            @if (editando() === i.id) {
              <input
                #nome
                class="edicao"
                maxlength="60"
                [value]="i.nome"
                [attr.aria-label]="'Nome de ' + i.nome"
              />
              <button
                class="botao"
                type="button"
                [disabled]="acao.ocupada()"
                (click)="renomear(i, nome.value)"
              >
                Salvar
              </button>
              <button class="botao botao-secundario" type="button" (click)="editando.set(null)">
                Voltar
              </button>
            } @else {
              <span class="nome">{{ i.nome }}{{ i.ativo ? '' : ' (desativado)' }}</span>
              @if (fixo(i)) {
                <span class="fixo">Fixo</span>
              } @else {
                @if (tipos()) {
                  <button
                    class="botao botao-secundario"
                    type="button"
                    [attr.aria-label]="'Subir ' + i.nome"
                    [disabled]="$first || acao.ocupada()"
                    (click)="mover($index, -1)"
                  >
                    ↑
                  </button>
                  <button
                    class="botao botao-secundario"
                    type="button"
                    [attr.aria-label]="'Descer ' + i.nome"
                    [disabled]="acao.ocupada() || !lista[$index + 1] || fixo(lista[$index + 1])"
                    (click)="mover($index, 1)"
                  >
                    ↓
                  </button>
                }
                <button
                  class="botao botao-secundario"
                  type="button"
                  [attr.aria-label]="'Renomear ' + i.nome"
                  (click)="editando.set(i.id)"
                >
                  Renomear
                </button>
                <button
                  class="botao botao-secundario"
                  type="button"
                  [attr.aria-label]="(i.ativo ? 'Desativar ' : 'Reativar ') + i.nome"
                  [disabled]="acao.ocupada()"
                  (click)="alternar(i)"
                >
                  {{ i.ativo ? 'Desativar' : 'Reativar' }}
                </button>
              }
            }
          </li>
        }
      </ul>
      <p class="aviso">
        Itens desativados somem dos formulários, mas continuam nas demandas que já os usam.
      </p>
    } @else {
      <p>Carregando…</p>
    }
  `,
  styles: `
    form .botao {
      justify-self: start;
    }
    .aviso {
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
      padding: 8px 8px 8px 16px;
      border: 1px solid var(--cor-borda);
      border-radius: var(--raio);
      background: var(--cor-superficie);
    }
    .nome {
      flex: 1 1 160px;
      overflow-wrap: anywhere;
    }
    .inativo .nome,
    .fixo {
      color: var(--cor-texto-secundario);
    }
    .fixo {
      padding-right: 8px;
      line-height: 44px;
    }
    .edicao {
      flex: 1 1 160px;
      min-width: 0;
      min-height: 44px;
      padding: 0 12px;
      border: 1px solid var(--cor-texto-secundario);
      border-radius: var(--raio);
      font: inherit;
    }
  `,
})
export class AdminLista {
  readonly colecao = input.required<'tipos' | 'bairros'>();

  private readonly listas = inject(Listas);
  protected readonly acao = new Acao();
  protected readonly texto = signal('');
  protected readonly aviso = signal('');
  protected readonly editando = signal<string | null>(null);

  protected readonly tipos = computed(() => this.colecao() === 'tipos');
  protected readonly itens = computed(() => this.listas[this.colecao()]());

  protected fixo(i: ItemLista): boolean {
    return this.tipos() && i.ordem === ORDEM_FINAL;
  }

  protected async criar(): Promise<void> {
    const { novos, repetidos } = separarNomes(
      this.texto(),
      (this.itens() ?? []).map((i) => i.nome),
    );
    const longo = novos.find((n) => n.length > TAMANHO_MAXIMO);
    if (longo) {
      this.aviso.set(`Nome longo demais (máximo de ${TAMANHO_MAXIMO} letras): ${longo}`);
      return;
    }
    const ok = await this.acao.executar(async () => {
      for (const nome of novos) await this.listas.criar(this.colecao(), nome);
    });
    if (!ok) return;
    this.texto.set('');
    this.aviso.set(
      [
        novos.length && `Adicionados: ${novos.join(', ')}.`,
        repetidos.length && `Já existiam: ${repetidos.join(', ')}.`,
      ]
        .filter(Boolean)
        .join(' '),
    );
  }

  protected async renomear(i: ItemLista, nome: string): Promise<void> {
    const outros = (this.itens() ?? []).filter((x) => x.id !== i.id).map((x) => x.nome);
    const { novos, repetidos } = separarNomes(nome, outros);
    if (repetidos.length) {
      this.aviso.set(`Já existe um item chamado ${repetidos[0]}.`);
      return;
    }
    if (!novos.length) return;
    this.aviso.set('');
    if (
      await this.acao.executar(() => this.listas.alterar(this.colecao(), i.id, { nome: novos[0] }))
    ) {
      this.editando.set(null);
    }
  }

  protected async alternar(i: ItemLista): Promise<void> {
    this.aviso.set('');
    await this.acao.executar(() => this.listas.alterar(this.colecao(), i.id, { ativo: !i.ativo }));
  }

  protected async mover(indice: number, passo: 1 | -1): Promise<void> {
    const ids = (this.itens() ?? []).filter((i) => !this.fixo(i)).map((i) => i.id);
    [ids[indice], ids[indice + passo]] = [ids[indice + passo], ids[indice]];
    this.aviso.set('');
    await this.acao.executar(() => this.listas.reordenar(ids));
  }
}

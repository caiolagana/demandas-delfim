import {
  Component,
  DOCUMENT,
  DestroyRef,
  computed,
  inject,
  input,
  resource,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { GeoPoint } from 'firebase/firestore';
import {
  Conteudo,
  Demanda,
  Foto,
  MAX_DESCRICAO,
  MAX_FOTOS,
  camposFaltando,
  faltaParaRascunho,
  podeEditar,
} from '../../core/demanda';
import { Demandas } from '../../core/demandas';
import { ErroApp } from '../../core/erros';
import { comprimir } from '../../core/imagem';
import { ItemLista, Listas } from '../../core/listas';
import { Sessao } from '../../core/sessao';
import { Confirmar } from '../../shared/confirmar';
import { Acao } from '../../shared/formulario';
import { ImagemFoto } from '../../shared/foto';
import { Mapa, Ponto, longeDoMunicipio } from '../../shared/mapa';

/** Foto no formulário: já gravada (`foto`) ou escolhida agora e ainda só no aparelho (`nova`). */
interface ItemFoto {
  chave: string;
  foto: Foto | null;
  nova: { blob: Blob; largura: number; altura: number } | null;
}

/** Formulário da demanda. Nada é gravado, nem as fotos, antes de clicar em um dos botões. */
@Component({
  selector: 'app-formulario-demanda',
  imports: [ReactiveFormsModule, Mapa, ImagemFoto, Confirmar],
  templateUrl: './formulario.html',
  styleUrl: './formulario.scss',
})
export class FormularioDemanda {
  readonly id = input.required<string>();
  /** null: rascunho novo, ainda sem documento. */
  readonly inicial = input.required<Demanda | null>();

  private readonly demandas = inject(Demandas);
  private readonly listas = inject(Listas);
  private readonly router = inject(Router);
  private readonly document = inject(DOCUMENT);
  private readonly eu = (() => {
    const e = inject(Sessao).estado();
    if (e.tipo !== 'ativo') throw new Error('Nenhum usuário ativo.');
    return { uid: e.conta.uid, perfil: e.usuario.perfil };
  })();

  protected readonly maxDescricao = MAX_DESCRICAO;
  protected readonly maxFotos = MAX_FOTOS;
  protected readonly form = inject(NonNullableFormBuilder).group({
    tipoId: '',
    descricao: '',
    bairroId: '',
    vereadorId: '',
  });
  private readonly valores = toSignal(this.form.valueChanges);
  protected readonly localizacao = signal<Ponto | null>(null);
  protected readonly longe = computed(() => {
    const p = this.localizacao();
    return !!p && longeDoMunicipio(p);
  });
  protected readonly fotos = signal<ItemFoto[]>([]);

  protected readonly rascunho = computed(
    () => (this.inicial()?.status ?? 'rascunho') === 'rascunho',
  );
  /** O vereador é sempre o associado das próprias demandas. */
  protected readonly vereadorFixo = computed(
    () => (this.inicial()?.autorPerfil ?? this.eu.perfil) === 'vereador',
  );
  /** O coautor edita o conteúdo, mas não repassa a demanda a outro vereador. */
  protected readonly trocaVereador = computed(
    () =>
      !this.vereadorFixo() &&
      ((this.inicial()?.autorId ?? this.eu.uid) === this.eu.uid || this.eu.perfil === 'admin'),
  );

  protected readonly tipos = computed(() =>
    this.opcoes(this.listas.tipos(), this.inicial()?.tipoId),
  );
  protected readonly bairros = computed(() =>
    this.opcoes(this.listas.bairros(), this.inicial()?.bairroId),
  );
  protected readonly vereadores = computed(() =>
    this.opcoes(this.listas.vereadores(), this.rascunho() ? null : this.inicial()?.vereadorId),
  );

  private readonly conteudo = computed<Conteudo>(() => {
    this.valores();
    const { tipoId, descricao, bairroId, vereadorId } = this.form.getRawValue();
    const p = this.localizacao();
    // Sem a lista carregada não dá para conferir a escolha: mantém a que já estava gravada.
    const carregada = !!this.listas.vereadores();
    const vereador = this.vereadores().find((v) => v.id === vereadorId);
    return {
      tipoId: tipoId || null,
      descricao,
      bairroId: bairroId || null,
      localizacao: p && new GeoPoint(p.latitude, p.longitude),
      // Escolhido e depois desativado: volta a constar como não preenchido.
      vereadorId: vereador || this.vereadorFixo() || !carregada ? vereadorId || null : null,
      vereadorNome: vereador?.nome ?? (carregada ? null : (this.inicial()?.vereadorNome ?? null)),
    };
  });
  protected readonly faltando = computed(() => camposFaltando(this.conteudo()));
  protected readonly faltaMinimo = computed(() => faltaParaRascunho(this.conteudo()));

  /** Há mudança que se perderia ao sair da tela. */
  private pendente = false;
  /** O documento já existe no banco. */
  protected readonly existe = signal(false);

  protected readonly acao = new Acao();
  protected readonly leituraFotos = new Acao();
  protected readonly buscaLocal = signal(false);
  protected readonly erroLocal = signal<string | null>(null);

  constructor() {
    const janela = this.document.defaultView;
    const aoFechar = (e: Event) => this.pendente && e.preventDefault();
    janela?.addEventListener('beforeunload', aoFechar);
    inject(DestroyRef).onDestroy(() => janela?.removeEventListener('beforeunload', aoFechar));
  }

  ngOnInit(): void {
    const d = this.inicial();
    this.existe.set(!!d);
    this.form.setValue({
      tipoId: d?.tipoId ?? '',
      descricao: d?.descricao ?? '',
      bairroId: d?.bairroId ?? '',
      vereadorId: d?.vereadorId ?? (this.vereadorFixo() ? this.eu.uid : ''),
    });
    if (!this.trocaVereador()) this.form.controls.vereadorId.disable();
    this.localizacao.set(d?.localizacao ?? null);
    this.fotos.set((d?.fotos ?? []).map((foto) => ({ chave: foto.caminho, foto, nova: null })));
    this.form.valueChanges.subscribe(() => (this.pendente = true));
  }

  // ---------- salvamento

  perderia(): boolean {
    return this.pendente;
  }
  descartar(): void {
    this.pendente = false;
  }

  protected async salvarRascunho(): Promise<void> {
    const ok = await this.acao.executar(async () => {
      if (navigator.onLine) {
        await this.criarSeNovo();
        await this.demandas.salvar(this.id(), {
          ...this.conteudo(),
          fotos: await this.enviarNovas(),
        });
        await this.apagarRemovidas();
        return;
      }
      if (this.fotos().some((f) => f.nova)) throw new ErroApp('app/fotos-sem-conexao');
      // Sem conexão a confirmação só chega depois: a gravação fica na fila do aparelho.
      const gravacao = this.existe()
        ? this.demandas.salvar(this.id(), this.conteudo())
        : this.demandas.criar(this.id(), this.conteudo());
      gravacao.catch((e) => console.error('[rascunho]', e));
    });
    if (ok) await this.sairPara(['/minhas-demandas']);
  }

  protected async registrar(): Promise<void> {
    const ok = await this.acao.executar(async () => {
      // Antes de tudo, para não deixar um rascunho criado se o registro não for possível.
      await this.demandas.conferirRegistro();
      await this.criarSeNovo();
      await this.demandas.registrar(this.id(), {
        ...this.conteudo(),
        fotos: await this.enviarNovas(),
      });
      await this.apagarRemovidas();
    });
    if (ok) await this.sairPara(['/demandas', this.id()]);
  }

  protected async salvar(): Promise<void> {
    // O coautor não envia o vereador: as regras recusam se o campo mudar.
    const { vereadorId, vereadorNome, ...resto } = this.conteudo();
    const mudouVereador = vereadorId !== this.inicial()?.vereadorId;
    const dados = mudouVereador ? { ...resto, vereadorId, vereadorNome } : resto;
    const ok = await this.acao.executar(async () => {
      if (!navigator.onLine) throw new ErroApp('app/sem-conexao');
      await this.demandas.salvar(this.id(), { ...dados, fotos: await this.enviarNovas() });
      await this.apagarRemovidas();
    });
    if (ok) await this.sairPara(['/demandas', this.id()]);
  }

  protected async excluir(): Promise<void> {
    const ok = await this.acao.executar(async () => {
      const atual = await this.demandas.ler(this.id());
      if (atual) await this.demandas.excluir(atual);
    });
    if (ok) await this.sairPara(['/minhas-demandas']);
  }

  /** As regras do Storage só aceitam fotos de uma demanda que já existe. */
  private async criarSeNovo(): Promise<void> {
    if (this.existe()) return;
    await this.demandas.criar(this.id(), this.conteudo());
    this.existe.set(true);
  }

  /** Envia as fotos novas. Se falhar no meio, a próxima tentativa continua de onde parou. */
  private async enviarNovas(): Promise<Foto[]> {
    for (const item of this.fotos()) {
      if (!item.nova) continue;
      const foto = await this.demandas.enviarFoto(this.id(), item.nova);
      this.fotos.update((l) => l.map((i) => (i === item ? { ...i, foto, nova: null } : i)));
    }
    return this.fotos().flatMap((i) => i.foto ?? []);
  }

  private async apagarRemovidas(): Promise<void> {
    const mantidas = new Set(this.fotos().map((i) => i.foto?.caminho));
    const removidas = (this.inicial()?.fotos ?? []).filter((f) => !mantidas.has(f.caminho));
    // A demanda já foi gravada sem elas: uma falha aqui só deixa um arquivo sem uso.
    await Promise.all(
      removidas.map((f) => this.demandas.apagarArquivo(f).catch((e) => console.warn('[foto]', e))),
    );
  }

  private sairPara(rota: string[]) {
    this.pendente = false;
    return this.router.navigate(rota, { replaceUrl: true });
  }

  // ---------- localização

  protected definirPonto(p: Ponto): void {
    this.erroLocal.set(null);
    this.localizacao.set(p);
    this.pendente = true;
  }

  protected usarMinhaLocalizacao(): void {
    if (!('geolocation' in navigator)) {
      this.erroLocal.set(
        'Este aparelho não informa a localização. Toque no mapa para marcar o local.',
      );
      return;
    }
    this.buscaLocal.set(true);
    this.erroLocal.set(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        this.buscaLocal.set(false);
        this.definirPonto({ latitude: coords.latitude, longitude: coords.longitude });
      },
      (e) => {
        this.buscaLocal.set(false);
        this.erroLocal.set(
          e.code === e.PERMISSION_DENIED
            ? 'A localização está bloqueada. Libere nas permissões do navegador ou toque no mapa para marcar o local.'
            : 'Não foi possível obter a localização. Tente de novo ou toque no mapa para marcar o local.',
        );
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 },
    );
  }

  // ---------- fotos

  protected async adicionarFotos(entrada: HTMLInputElement): Promise<void> {
    const arquivos = [...(entrada.files ?? [])].slice(0, MAX_FOTOS - this.fotos().length);
    entrada.value = '';
    await this.leituraFotos.executar(async () => {
      for (const arquivo of arquivos) {
        const nova = await comprimir(arquivo);
        this.fotos.update((l) => [...l, { chave: crypto.randomUUID(), foto: null, nova }]);
        this.pendente = true;
      }
    });
  }

  protected removerFoto(item: ItemFoto): void {
    this.fotos.update((l) => l.filter((i) => i !== item));
    this.pendente = true;
  }

  /** Itens ativos, mais o já escolhido, mesmo que tenha sido desativado. */
  private opcoes(lista: ItemLista[] | undefined, atual: string | null | undefined): ItemLista[] {
    return (lista ?? []).filter((i) => i.ativo || i.id === atual);
  }
}

/** Carrega a demanda e abre o formulário. */
@Component({
  selector: 'app-editar-demanda',
  imports: [RouterLink, FormularioDemanda],
  template: `
    @if (demanda.isLoading()) {
      <p>Carregando…</p>
    } @else if (demanda.error()) {
      <h1>Não foi possível abrir a demanda</h1>
      <p>Verifique a conexão ou se você tem acesso a ela.</p>
      <button class="botao" type="button" (click)="demanda.reload()">Tentar de novo</button>
    } @else if (bloqueada()) {
      <h1>Esta demanda não pode mais ser editada</h1>
      <p><a [routerLink]="['/demandas', id()]">Ver a demanda</a></p>
    } @else {
      <!-- O track recria o formulário quando o id muda, como ao clicar em "Nova" daqui mesmo. -->
      @for (i of [id()]; track i) {
        <app-formulario-demanda [id]="i" [inicial]="demanda.value() ?? null" />
      }
    }
  `,
})
export class EditarDemanda {
  readonly id = input.required<string>();

  private readonly demandas = inject(Demandas);
  private readonly sessao = inject(Sessao);
  private readonly janela = inject(DOCUMENT).defaultView;
  private readonly formulario = viewChild(FormularioDemanda);

  /** Usado pela rota antes de sair da tela. */
  podeSair(): boolean {
    const formulario = this.formulario();
    if (!formulario?.perderia()) return true;
    const sair = !!this.janela?.confirm(
      'Há alterações que ainda não foram salvas. Sair e perdê-las?',
    );
    // "Nova" redireciona e passa por aqui outra vez: não perguntar de novo.
    if (sair) formulario.descartar();
    return sair;
  }

  protected readonly demanda = resource({
    params: () => this.id(),
    loader: async ({ params: id }) => {
      try {
        return await this.demandas.ler(id);
      } catch (e) {
        // Sem conexão e sem cópia local: se veio de "Nova", é um rascunho novo.
        if ((e as { code?: string }).code === 'unavailable' && this.janela?.history.state?.nova)
          return null;
        throw e;
      }
    },
  });

  protected readonly bloqueada = computed(() => {
    const d = this.demanda.value();
    const e = this.sessao.estado();
    return !!d && e.tipo === 'ativo' && !podeEditar(d, e.conta.uid, e.usuario.perfil);
  });
}

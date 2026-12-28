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
import { comprimir } from '../../core/imagem';
import { ItemLista, Listas } from '../../core/listas';
import { Sessao } from '../../core/sessao';
import { Confirmar } from '../../shared/confirmar';
import { Acao } from '../../shared/formulario';
import { ImagemFoto } from '../../shared/foto';
import { Mapa, Ponto, longeDoMunicipio } from '../../shared/mapa';

const ESPERA_MS = 800;

/**
 * Formulário da demanda. Em rascunho, salva sozinho, a partir de descrição e bairro, e oferece "Registrar"; em preparação,
 * salva só pelo botão, porque a demanda já é pública e não pode ficar incompleta.
 */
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
  protected readonly fotos = signal<Foto[]>([]);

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

  /** Houve mudança ainda não entregue ao Firestore. */
  private pendente = false;
  private relogio?: ReturnType<typeof setTimeout>;
  /** Presente depois que o documento existe; resolve quando o servidor confirma a criação. */
  private criacao: Promise<void> | null = null;
  protected readonly existe = signal(false);
  protected readonly situacao = signal<'' | 'salvando' | 'salvo' | 'na-fila' | 'erro'>('');

  protected readonly acao = new Acao();
  protected readonly envioFotos = new Acao();
  protected readonly buscaLocal = signal(false);
  protected readonly erroLocal = signal<string | null>(null);

  constructor() {
    const aoEsconder = () => this.document.visibilityState === 'hidden' && this.descarregar();
    this.document.addEventListener('visibilitychange', aoEsconder);
    inject(DestroyRef).onDestroy(() => {
      this.document.removeEventListener('visibilitychange', aoEsconder);
      this.descarregar();
    });
  }

  ngOnInit(): void {
    const d = this.inicial();
    if (d) this.criacao = Promise.resolve();
    this.existe.set(!!d);
    this.form.setValue({
      tipoId: d?.tipoId ?? '',
      descricao: d?.descricao ?? '',
      bairroId: d?.bairroId ?? '',
      vereadorId: d?.vereadorId ?? (this.vereadorFixo() ? this.eu.uid : ''),
    });
    if (!this.trocaVereador()) this.form.controls.vereadorId.disable();
    this.localizacao.set(d?.localizacao ?? null);
    this.fotos.set(d?.fotos ?? []);
    this.form.valueChanges.subscribe(() => this.mudou());
  }

  // ---------- salvamento

  private mudou(): void {
    this.pendente = true;
    this.situacao.set('');
    if (!this.rascunho()) return;
    clearTimeout(this.relogio);
    this.relogio = setTimeout(() => this.descarregar(), ESPERA_MS);
  }

  /** Grava o rascunho agora, se houver mudança. */
  private descarregar(): void {
    clearTimeout(this.relogio);
    if (!this.pendente || !this.rascunho() || this.faltaMinimo().length) return;
    this.pendente = false;
    const gravacao = this.gravar();
    this.situacao.set(navigator.onLine ? 'salvando' : 'na-fila');
    gravacao.then(
      () => !this.pendente && this.situacao.set('salvo'),
      (e) => {
        console.error('[rascunho]', e);
        this.situacao.set('erro');
      },
    );
  }

  private gravar(): Promise<void> {
    if (this.criacao) return this.demandas.salvar(this.id(), this.conteudo());
    this.existe.set(true);
    this.criacao = this.demandas.criar(this.id(), this.conteudo()).catch((e) => {
      // Recusada: a próxima tentativa cria de novo, em vez de alterar o que não existe.
      this.criacao = null;
      this.existe.set(false);
      throw e;
    });
    return this.criacao;
  }

  /** Há mudanças que se perderiam ao sair da tela? */
  perderia(): boolean {
    return this.pendente && (!this.rascunho() || this.faltaMinimo().length > 0);
  }

  protected async salvarRascunho(): Promise<void> {
    clearTimeout(this.relogio);
    const ok = await this.acao.executar(async () => {
      const gravacao = this.gravar();
      // Sem conexão a confirmação não chega, mas o rascunho já está na fila do aparelho.
      if (navigator.onLine) await gravacao;
      else gravacao.catch((e) => console.error('[rascunho]', e));
    });
    if (!ok) return;
    this.pendente = false;
    await this.sairPara(['/minhas-demandas']);
  }

  protected async registrar(): Promise<void> {
    clearTimeout(this.relogio);
    this.pendente = false;
    const ok = await this.acao.executar(async () => {
      await this.gravarSeNovo();
      await this.demandas.registrar(this.id(), this.conteudo());
    });
    if (ok) await this.sairPara(['/demandas', this.id()]);
    else this.pendente = true;
  }

  protected async salvar(): Promise<void> {
    // O coautor não envia o vereador: as regras recusam se o campo mudar.
    const { vereadorId, vereadorNome, ...resto } = this.conteudo();
    const mudouVereador = vereadorId !== this.inicial()?.vereadorId;
    const dados = mudouVereador ? { ...resto, vereadorId, vereadorNome } : resto;
    if (await this.acao.executar(() => this.demandas.salvar(this.id(), dados))) {
      this.pendente = false;
      await this.sairPara(['/demandas', this.id()]);
    }
  }

  protected async excluir(): Promise<void> {
    clearTimeout(this.relogio);
    this.pendente = false;
    const ok = await this.acao.executar(async () => {
      if (!this.criacao) return;
      await this.criacao;
      const atual = await this.demandas.ler(this.id());
      if (atual) await this.demandas.excluir(atual);
    });
    if (ok) await this.sairPara(['/minhas-demandas']);
  }

  private async gravarSeNovo(): Promise<void> {
    await (this.criacao ?? this.gravar());
  }

  private sairPara(rota: string[]) {
    return this.router.navigate(rota, { replaceUrl: true });
  }

  // ---------- localização

  protected definirPonto(p: Ponto): void {
    this.erroLocal.set(null);
    this.localizacao.set(p);
    this.mudou();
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

  // ---------- fotos: gravadas assim que adicionadas ou removidas

  protected async adicionarFotos(entrada: HTMLInputElement): Promise<void> {
    const arquivos = [...(entrada.files ?? [])].slice(0, MAX_FOTOS - this.fotos().length);
    entrada.value = '';
    await this.envioFotos.executar(async () => {
      // As regras do Storage exigem que a demanda já exista no servidor.
      if (navigator.onLine) await this.gravarSeNovo();
      for (const arquivo of arquivos) {
        const foto = await this.demandas.enviarFoto(this.id(), await comprimir(arquivo));
        const fotos = [...this.fotos(), foto];
        await this.demandas.salvar(this.id(), { fotos });
        this.fotos.set(fotos);
      }
    });
  }

  protected async removerFoto(foto: Foto): Promise<void> {
    await this.envioFotos.executar(async () => {
      const fotos = this.fotos().filter((f) => f !== foto);
      await this.demandas.salvar(this.id(), { fotos });
      this.fotos.set(fotos);
      await this.demandas.apagarArquivo(foto);
    });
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
    return (
      !this.formulario()?.perderia() ||
      !!this.janela?.confirm('Há alterações que ainda não foram salvas. Sair e perdê-las?')
    );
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

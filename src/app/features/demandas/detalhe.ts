import { DatePipe } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import type { Timestamp } from 'firebase/firestore';
import { switchMap } from 'rxjs';
import { podeEditar, podeExcluir } from '../../core/demanda';
import { Demandas } from '../../core/demandas';
import { Listas, nomeDe } from '../../core/listas';
import { Sessao } from '../../core/sessao';
import { ROTULO_PERFIL } from '../../core/usuario';
import { Confirmar } from '../../shared/confirmar';
import { Acao } from '../../shared/formulario';
import { ImagemFoto } from '../../shared/foto';
import { Mapa } from '../../shared/mapa';
import { ChipStatus } from '../../shared/status';

@Component({
  selector: 'app-detalhe-demanda',
  imports: [RouterLink, DatePipe, ChipStatus, ImagemFoto, Mapa, Confirmar],
  templateUrl: './detalhe.html',
  styleUrl: './detalhe.scss',
})
export class DetalheDemanda {
  readonly id = input.required<string>();

  private readonly demandas = inject(Demandas);
  private readonly router = inject(Router);
  private readonly sessao = inject(Sessao);
  private readonly listas = inject(Listas);
  protected readonly rotuloPerfil = ROTULO_PERFIL;

  /** undefined: carregando. null: não existe ou não é visível. */
  protected readonly demanda = toSignal(
    toObservable(this.id).pipe(switchMap((id) => this.demandas.observar(id))),
  );
  protected readonly tipo = computed(() =>
    nomeDe(this.listas.tipos(), this.demanda()?.tipoId ?? null),
  );
  protected readonly bairro = computed(() =>
    nomeDe(this.listas.bairros(), this.demanda()?.bairroId ?? null),
  );

  protected readonly editavel = computed(() => {
    const d = this.demanda();
    const e = this.sessao.estado();
    return !!d && e.tipo === 'ativo' && podeEditar(d, e.conta.uid, e.usuario.perfil);
  });

  protected readonly excluivel = computed(() => {
    const d = this.demanda();
    const e = this.sessao.estado();
    return !!d && e.tipo === 'ativo' && podeExcluir(d, e.conta.uid);
  });
  protected readonly exclusao = new Acao();

  protected async excluir(): Promise<void> {
    const d = this.demanda();
    if (!d) return;
    await this.exclusao.executar(async () => {
      await this.demandas.excluir(d);
      await this.router.navigateByUrl('/minhas-demandas', { replaceUrl: true });
    });
  }

  protected readonly rota = computed(() => {
    const l = this.demanda()?.localizacao;
    return l
      ? `https://www.google.com/maps/search/?api=1&query=${l.latitude},${l.longitude}`
      : null;
  });

  protected readonly etapas = computed(() => {
    const d = this.demanda();
    if (!d) return [];
    const todas: [string, Timestamp | undefined, string?][] = [
      ['Criada', d.criadoEm],
      ['Registrada', d.registradaEm],
      ['Enviada', d.enviadaEm],
      ['Recebida', d.recebidaEm],
      ['Início da execução', d.inicioExecucaoEm],
      ['Entregue', d.entregueEm],
      ['Arquivada', d.arquivadaEm, d.motivoArquivamento],
      ['Cancelada', d.canceladaEm, d.motivoCancelamento],
    ];
    return todas.flatMap(([rotulo, em, motivo]) =>
      em ? [{ rotulo, em: em.toDate(), motivo }] : [],
    );
  });
}

import type { GeoPoint, Timestamp } from 'firebase/firestore';
import { Perfil } from './usuario';

export type Status =
  | 'rascunho'
  | 'preparacao'
  | 'enviada'
  | 'recebida'
  | 'execucao'
  | 'entregue'
  | 'arquivada'
  | 'cancelada';

export const ROTULO_STATUS: Record<Status, string> = {
  rascunho: 'Rascunho',
  preparacao: 'Em preparação',
  enviada: 'Enviada',
  recebida: 'Recebida',
  execucao: 'Em execução',
  entregue: 'Entregue',
  arquivada: 'Arquivada',
  cancelada: 'Cancelada',
};

export interface Foto {
  /** Caminho no Storage. Não é uma URL: o acesso passa pelas regras. */
  caminho: string;
  largura: number;
  altura: number;
}

/** O que as pessoas preenchem. Em rascunho, só descrição e bairro são exigidos. */
export interface Conteudo {
  descricao: string;
  tipoId: string | null;
  bairroId: string | null;
  localizacao: GeoPoint | null;
  vereadorId: string | null;
  vereadorNome: string | null;
}

/** Documento demandas/{id}. */
export interface Demanda extends Conteudo {
  id: string;
  protocolo?: string;
  status: Status;
  fotos: Foto[];
  autorId: string;
  autorNome: string;
  autorPerfil: Perfil;
  criadoEm: Timestamp;
  atualizadoEm: Timestamp;
  atualizadoPor: string;
  registradaEm?: Timestamp;
  enviadaEm?: Timestamp;
  recebidaEm?: Timestamp;
  inicioExecucaoEm?: Timestamp;
  entregueEm?: Timestamp;
  arquivadaEm?: Timestamp;
  motivoArquivamento?: string;
  canceladaEm?: Timestamp;
  motivoCancelamento?: string;
}

export const MAX_DESCRICAO = 2000;
export const MAX_FOTOS = 6;

/** O mínimo para existir um rascunho. */
export function faltaParaRascunho(c: Conteudo): string[] {
  return camposFaltando(c).filter((campo) => campo === 'descrição' || campo === 'bairro');
}

/** Nomes dos campos obrigatórios vazios. Fotos são o único campo opcional. */
export function camposFaltando(c: Conteudo): string[] {
  const falta: string[] = [];
  if (!c.tipoId) falta.push('tipo');
  if (!c.descricao.trim()) falta.push('descrição');
  if (!c.bairroId) falta.push('bairro');
  if (!c.localizacao) falta.push('localização');
  if (!c.vereadorId) falta.push('vereador');
  return falta;
}

/** Espelha as regras de edição de firestore.rules, para decidir o que mostrar. */
export function podeEditar(d: Demanda, uid: string, perfil: Perfil): boolean {
  if (d.status === 'rascunho') return d.autorId === uid;
  return (
    d.status === 'preparacao' && (d.autorId === uid || d.vereadorId === uid || perfil === 'admin')
  );
}

/** Só o autor exclui, e só até o envio. */
export function podeExcluir(d: Demanda, uid: string): boolean {
  return d.autorId === uid && (d.status === 'rascunho' || d.status === 'preparacao');
}

/** Quando a demanda entrou na etapa atual. */
export function inicioDaEtapa(d: Demanda): Timestamp {
  const datas: Record<Status, Timestamp | undefined> = {
    rascunho: d.criadoEm,
    preparacao: d.registradaEm,
    enviada: d.enviadaEm,
    recebida: d.recebidaEm,
    execucao: d.inicioExecucaoEm,
    entregue: d.entregueEm,
    arquivada: d.arquivadaEm,
    cancelada: d.canceladaEm,
  };
  return datas[d.status] ?? d.criadoEm;
}

export function tempoNaEtapa(d: Demanda, agora = Date.now()): string {
  const dias = Math.floor((agora - inicioDaEtapa(d).toMillis()) / 86_400_000);
  return dias < 1 ? 'há menos de 1 dia' : dias === 1 ? 'há 1 dia' : `há ${dias} dias`;
}

/** Documento demandas/{id}/historico/{evento}, escrito pelas Cloud Functions. */
export interface Evento {
  id: string;
  acao: 'status' | 'tipo' | 'vereador' | 'edicao';
  de?: string;
  para?: string;
  motivo?: string;
  porId: string;
  porNome: string;
  porPerfil: Perfil;
  em: Timestamp;
}

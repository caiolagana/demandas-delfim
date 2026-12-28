// Só imports de tipo: os testes das regras leem este arquivo direto no Node.
import type { Demanda, Status } from './demanda';
import type { Perfil } from './usuario';

type CampoData =
  'enviadaEm' | 'recebidaEm' | 'inicioExecucaoEm' | 'entregueEm' | 'arquivadaEm' | 'canceladaEm';

export interface Transicao {
  de: Status[];
  para: Status;
  /** Quem move, além do admin, salvo `semAdmin`. "associado" é o vereador da demanda. */
  quem: 'associado' | 'executivo';
  /** O admin não envia: a decisão é do vereador. */
  semAdmin?: true;
  data: CampoData;
  motivo?: 'motivoArquivamento' | 'motivoCancelamento';
  /** Texto do botão. */
  acao: string;
}

/**
 * O fluxo depois do registro. É o que decide botões e colunas de destino; a garantia real
 * está em firestore.rules, e tests/rules/fluxo.test.mjs confere que os dois coincidem.
 */
export const TRANSICOES: Transicao[] = [
  {
    de: ['preparacao'],
    para: 'enviada',
    quem: 'associado',
    semAdmin: true,
    data: 'enviadaEm',
    acao: 'Enviar',
  },
  {
    de: ['preparacao'],
    para: 'arquivada',
    quem: 'associado',
    data: 'arquivadaEm',
    motivo: 'motivoArquivamento',
    acao: 'Arquivar',
  },
  { de: ['enviada'], para: 'recebida', quem: 'executivo', data: 'recebidaEm', acao: 'Receber' },
  {
    de: ['recebida'],
    para: 'execucao',
    quem: 'executivo',
    data: 'inicioExecucaoEm',
    acao: 'Iniciar execução',
  },
  { de: ['execucao'], para: 'entregue', quem: 'executivo', data: 'entregueEm', acao: 'Entregar' },
  {
    de: ['enviada', 'recebida', 'execucao'],
    para: 'cancelada',
    quem: 'executivo',
    data: 'canceladaEm',
    motivo: 'motivoCancelamento',
    acao: 'Cancelar demanda',
  },
];

type Resumo = Pick<Demanda, 'status' | 'vereadorId'>;

export function transicoesDe(d: Resumo, uid: string, perfil: Perfil): Transicao[] {
  return TRANSICOES.filter(
    (t) =>
      t.de.includes(d.status) &&
      ((perfil === 'admin' && !t.semAdmin) ||
        (t.quem === 'executivo'
          ? perfil === 'executivo'
          : perfil === 'vereador' && d.vereadorId === uid)),
  );
}

/** O tipo pode ser corrigido até o início da execução. */
export function podeMudarTipo(d: Resumo, perfil: Perfil): boolean {
  return (
    (d.status === 'enviada' || d.status === 'recebida') &&
    (perfil === 'executivo' || perfil === 'admin')
  );
}

/**
 * Colunas do board, iguais para todos. Rascunhos ficam em "Minhas demandas"; arquivadas e
 * canceladas, na tela própria.
 */
export const COLUNAS: Status[] = ['preparacao', 'enviada', 'recebida', 'execucao', 'entregue'];

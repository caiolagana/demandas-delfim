import { Demanda, Status } from '../../core/demanda';

type Data = { toDate(): Date; toMillis(): number };

const DIA = 86_400_000;
const DESCARTADAS: Status[] = ['arquivada', 'cancelada'];
const EM_ANDAMENTO: Status[] = ['preparacao', 'enviada', 'recebida', 'execucao'];

/** Início do período: o dia 1 do mês, contando o atual como um dos `meses`. 0: tudo. */
export function inicioDoPeriodo(meses: number, agora = new Date()): Date {
  return meses ? new Date(agora.getFullYear(), agora.getMonth() - meses + 1, 1) : new Date(0);
}

export interface Contagem {
  id: string;
  total: number;
}

export interface Coluna {
  inicio: Date;
  registradas: number;
  entregues: number;
}

export interface TempoEtapa {
  status: Status;
  /** Dias, ou null se nenhuma demanda concluiu a etapa no período. */
  media: number | null;
  total: number;
}

export interface Indicadores {
  abertas: number;
  emExecucao: number;
  maisAntigas: Demanda[];
  registradas: number;
  entregues: number;
  arquivadas: number;
  canceladas: number;
  porTipo: Contagem[];
  porBairro: Contagem[];
  /** Uma coluna por mês, ou por ano se o período for longo. */
  colunas: Coluna[];
  porAno: boolean;
  etapas: TempoEtapa[];
  /** Do registro à entrega. */
  tempoTotal: number | null;
}

/**
 * Arquivadas e canceladas só entram nos próprios totais: como nem todo perfil as vê, incluí-las
 * nos demais faria cada pessoa ver números diferentes.
 */
export function calcular(demandas: Demanda[], desde: Date, agora = new Date()): Indicadores {
  const noPeriodo = (d?: Data) => !!d && d.toMillis() >= desde.getTime();
  const validas = demandas.filter(
    (d) => d.status !== 'rascunho' && !DESCARTADAS.includes(d.status),
  );
  const abertas = validas.filter((d) => EM_ANDAMENTO.includes(d.status));
  const registradas = validas.filter((d) => noPeriodo(d.registradaEm));
  const entregues = validas.filter((d) => d.status === 'entregue' && noPeriodo(d.entregueEm));

  // Média das passagens pela etapa que terminaram no período.
  const media = (de: (d: Demanda) => Data | undefined, ate: (d: Demanda) => Data | undefined) => {
    const dias = validas.flatMap((d) => {
      const [i, f] = [de(d), ate(d)];
      return i && f && noPeriodo(f) ? [(f.toMillis() - i.toMillis()) / DIA] : [];
    });
    return {
      media: dias.length ? dias.reduce((a, b) => a + b, 0) / dias.length : null,
      total: dias.length,
    };
  };

  return {
    abertas: abertas.length,
    emExecucao: abertas.filter((d) => d.status === 'execucao').length,
    maisAntigas: abertas
      .sort((a, b) => (a.registradaEm?.toMillis() ?? 0) - (b.registradaEm?.toMillis() ?? 0))
      .slice(0, 5),
    registradas: registradas.length,
    entregues: entregues.length,
    arquivadas: demandas.filter((d) => d.status === 'arquivada' && noPeriodo(d.arquivadaEm)).length,
    canceladas: demandas.filter((d) => d.status === 'cancelada' && noPeriodo(d.canceladaEm)).length,
    porTipo: contar(registradas, (d) => d.tipoId),
    porBairro: contar(registradas, (d) => d.bairroId),
    ...agrupar(registradas, entregues, desde, agora),
    etapas: [
      {
        status: 'preparacao',
        ...media(
          (d) => d.registradaEm,
          (d) => d.enviadaEm,
        ),
      },
      {
        status: 'enviada',
        ...media(
          (d) => d.enviadaEm,
          (d) => d.recebidaEm,
        ),
      },
      {
        status: 'recebida',
        ...media(
          (d) => d.recebidaEm,
          (d) => d.inicioExecucaoEm,
        ),
      },
      {
        status: 'execucao',
        ...media(
          (d) => d.inicioExecucaoEm,
          (d) => d.entregueEm,
        ),
      },
    ],
    tempoTotal: media(
      (d) => d.registradaEm,
      (d) => d.entregueEm,
    ).media,
  };
}

function contar(demandas: Demanda[], chave: (d: Demanda) => string | null): Contagem[] {
  const totais = new Map<string, number>();
  for (const d of demandas) {
    const id = chave(d);
    if (id) totais.set(id, (totais.get(id) ?? 0) + 1);
  }
  return [...totais].map(([id, total]) => ({ id, total })).sort((a, b) => b.total - a.total);
}

const MAX_MESES = 24;

function agrupar(registradas: Demanda[], entregues: Demanda[], desde: Date, agora: Date) {
  const datasR = registradas.map((d) => d.registradaEm!.toDate());
  const datasE = entregues.map((d) => d.entregueEm!.toDate());
  // Em "Tudo", começa na primeira demanda, não em 1970.
  const primeira = desde.getTime()
    ? desde
    : new Date(Math.min(agora.getTime(), ...[...datasR, ...datasE].map((d) => d.getTime())));

  const mes = (d: Date) => d.getFullYear() * 12 + d.getMonth();
  const porAno = mes(agora) - mes(primeira) >= MAX_MESES;
  const indice = (d: Date) => (porAno ? d.getFullYear() : mes(d));

  const colunas: Coluna[] = [];
  for (let i = indice(primeira); i <= indice(agora); i++) {
    colunas.push({
      inicio: porAno ? new Date(i, 0, 1) : new Date(Math.floor(i / 12), i % 12, 1),
      registradas: datasR.filter((d) => indice(d) === i).length,
      entregues: datasE.filter((d) => indice(d) === i).length,
    });
  }
  return { colunas, porAno };
}

/** Marcas do eixo, de 0 a um valor redondo que cobre o máximo. */
export function marcas(maximo: number): number[] {
  const bruto = Math.max(1, maximo) / 4;
  const potencia = 10 ** Math.floor(Math.log10(bruto));
  const passo = Math.max(
    1,
    [1, 2, 5, 10].map((n) => n * potencia).find((n) => n >= bruto)!,
  );
  return Array.from({ length: Math.ceil(Math.max(1, maximo) / passo) + 1 }, (_, i) => i * passo);
}

export function emDias(dias: number | null): string {
  if (dias === null) return '—';
  if (dias < 1) return 'menos de 1 dia';
  const n = dias.toLocaleString('pt-BR', { maximumFractionDigits: dias < 10 ? 1 : 0 });
  return n === '1' ? '1 dia' : `${n} dias`;
}

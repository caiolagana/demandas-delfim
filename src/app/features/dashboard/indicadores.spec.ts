import { Timestamp } from 'firebase/firestore';
import { Demanda } from '../../core/demanda';
import { calcular, emDias, inicioDoPeriodo, marcas } from './indicadores';

const agora = new Date(2026, 5, 15, 12);
const em = (mes: number, dia: number, ano = 2026) =>
  Timestamp.fromDate(new Date(ano, mes - 1, dia, 12));
const d = (id: string, x: Partial<Demanda>) =>
  ({ id, tipoId: 'obras', bairroId: 'centro', ...x }) as Demanda;

const demandas = [
  d('entregue', {
    status: 'entregue',
    registradaEm: em(3, 1),
    enviadaEm: em(3, 3),
    recebidaEm: em(3, 7),
    inicioExecucaoEm: em(5, 1),
    entregueEm: em(5, 11),
  }),
  d('execucao', {
    status: 'execucao',
    tipoId: 'agua',
    registradaEm: em(4, 1),
    enviadaEm: em(4, 5),
    recebidaEm: em(4, 5),
    inicioExecucaoEm: em(6, 1),
  }),
  d('preparacao', { status: 'preparacao', registradaEm: em(6, 10) }),
  d('antiga', { status: 'enviada', registradaEm: em(12, 1, 2025), enviadaEm: em(12, 2, 2025) }),
  d('cancelada', { status: 'cancelada', registradaEm: em(5, 1), canceladaEm: em(5, 2) }),
  d('arquivada', { status: 'arquivada', registradaEm: em(1, 1), arquivadaEm: em(1, 2) }),
  d('rascunho', { status: 'rascunho' }),
];

it('o período começa no dia 1', () => {
  expect(inicioDoPeriodo(1, agora)).toEqual(new Date(2026, 5, 1));
  expect(inicioDoPeriodo(12, agora)).toEqual(new Date(2025, 6, 1));
  expect(inicioDoPeriodo(0, agora).getTime()).toBe(0);
});

it('separa o que está aberto agora do que ocorreu no período', () => {
  const i = calcular(demandas, inicioDoPeriodo(3, agora), agora);
  expect([i.abertas, i.emExecucao]).toEqual([3, 1]);
  expect(i.maisAntigas.map((x) => x.id)).toEqual(['antiga', 'execucao', 'preparacao']);
  expect([i.registradas, i.entregues, i.canceladas, i.arquivadas]).toEqual([2, 1, 1, 0]);
  expect(i.porTipo).toEqual([
    { id: 'agua', total: 1 },
    { id: 'obras', total: 1 },
  ]);
  expect(i.colunas.map((c) => [c.inicio.getMonth() + 1, c.registradas, c.entregues])).toEqual([
    [4, 1, 0],
    [5, 0, 1],
    [6, 1, 0],
  ]);
});

it('tempo médio usa só as passagens concluídas no período', () => {
  const i = calcular(demandas, inicioDoPeriodo(3, agora), agora);
  expect(i.etapas.map((e) => [e.media, e.total])).toEqual([
    [4, 1],
    [0, 1],
    [(55 + 57) / 2, 2],
    [10, 1],
  ]);
  expect(i.tempoTotal).toBe(71);
});

it('em "Tudo", começa na primeira demanda e agrupa por ano se passar de 24 meses', () => {
  const curto = calcular(demandas, new Date(0), agora);
  expect([curto.porAno, curto.colunas.length]).toEqual([false, 7]);
  const velha = d('velha', { status: 'enviada', registradaEm: em(2, 1, 2023) });
  const longo = calcular([...demandas, velha], new Date(0), agora);
  expect([longo.porAno, longo.colunas.map((c) => c.registradas)]).toEqual([true, [1, 0, 1, 3]]);
});

it('sem demandas não quebra', () => {
  const i = calcular([], new Date(0), agora);
  expect([i.registradas, i.colunas.length, i.tempoTotal]).toEqual([0, 1, null]);
});

it('marcas do eixo e dias por extenso', () => {
  expect([marcas(0), marcas(3), marcas(17), marcas(100)]).toEqual([
    [0, 1],
    [0, 1, 2, 3],
    [0, 5, 10, 15, 20],
    [0, 50, 100],
  ]);
  expect([null, 0.4, 1, 3.25, 41.6].map(emDias)).toEqual([
    '—',
    'menos de 1 dia',
    '1 dia',
    '3,3 dias',
    '42 dias',
  ]);
});

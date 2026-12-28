import { Timestamp } from 'firebase/firestore';
import { Demanda } from '../../core/demanda';
import { SEM_FILTROS, filtrar, ordenar } from './filtros';

const d = (extra: object) =>
  ({
    descricao: '',
    autorNome: '',
    tipoId: 'obras',
    bairroId: 'b',
    vereadorId: 'v',
    ...extra,
  }) as Demanda;
const ids = (l: Demanda[]) => l.map((x) => x.id);

describe('filtros do board', () => {
  const lista = [
    d({ id: '1', descricao: 'Falta de Água', protocolo: '2027-0001' }),
    d({ id: '2', descricao: 'Buraco', autorNome: 'José', tipoId: 'agua' }),
  ];

  it('busca sem acento em descrição, autor e protocolo', () => {
    expect(ids(filtrar(lista, { ...SEM_FILTROS, texto: 'agua' }))).toEqual(['1']);
    expect(ids(filtrar(lista, { ...SEM_FILTROS, texto: ' JOSE ' }))).toEqual(['2']);
    expect(ids(filtrar(lista, { ...SEM_FILTROS, texto: '0001' }))).toEqual(['1']);
  });

  it('combina filtros', () => {
    expect(ids(filtrar(lista, SEM_FILTROS))).toEqual(['1', '2']);
    expect(ids(filtrar(lista, { ...SEM_FILTROS, tipoId: 'agua' }))).toEqual(['2']);
    expect(ids(filtrar(lista, { ...SEM_FILTROS, tipoId: 'agua', texto: 'falta' }))).toEqual([]);
  });

  it('ordena abertas da mais antiga e encerradas da mais recente', () => {
    const em = (n: number) => Timestamp.fromMillis(n);
    expect(
      ids(
        ordenar([
          d({ id: 'b', status: 'enviada', enviadaEm: em(2) }),
          d({ id: 'a', status: 'enviada', enviadaEm: em(1) }),
        ]),
      ),
    ).toEqual(['a', 'b']);
    expect(
      ids(
        ordenar([
          d({ id: 'a', status: 'entregue', entregueEm: em(1) }),
          d({ id: 'b', status: 'entregue', entregueEm: em(2) }),
        ]),
      ),
    ).toEqual(['b', 'a']);
  });
});

import { GeoPoint, Timestamp } from 'firebase/firestore';
import {
  Conteudo,
  Demanda,
  Status,
  camposFaltando,
  faltaParaRascunho,
  podeEditar,
  podeExcluir,
  tempoNaEtapa,
} from './demanda';

const completo: Conteudo = {
  descricao: 'Buraco',
  tipoId: 'obras',
  bairroId: 'centro',
  localizacao: new GeoPoint(-22.5, -45.28),
  vereadorId: 'vera',
  vereadorNome: 'Vera',
};

describe('camposFaltando', () => {
  it('não exige fotos', () => expect(camposFaltando(completo)).toEqual([]));

  it('lista todos os vazios e ignora espaços', () =>
    expect(
      camposFaltando({
        descricao: '  ',
        tipoId: null,
        bairroId: null,
        localizacao: null,
        vereadorId: null,
        vereadorNome: null,
      }),
    ).toEqual(['tipo', 'descrição', 'bairro', 'localização', 'vereador']));
});

describe('faltaParaRascunho', () => {
  it('exige só descrição e bairro', () => {
    const minimo = { ...completo, tipoId: null, localizacao: null, vereadorId: null };
    expect(faltaParaRascunho(minimo)).toEqual([]);
    expect(faltaParaRascunho({ ...minimo, descricao: ' ', bairroId: null })).toEqual([
      'descrição',
      'bairro',
    ]);
  });
});

describe('podeEditar', () => {
  const d = (status: Status) => ({ ...completo, status, autorId: 'ana' }) as Demanda;

  it('rascunho: só o autor, nem o admin', () => {
    expect(podeEditar(d('rascunho'), 'ana', 'cidadao')).toBe(true);
    expect(podeEditar(d('rascunho'), 'vera', 'vereador')).toBe(false);
    expect(podeEditar(d('rascunho'), 'chefe', 'admin')).toBe(false);
  });

  it('em preparação: autor, vereador associado e admin', () => {
    expect(podeEditar(d('preparacao'), 'ana', 'cidadao')).toBe(true);
    expect(podeEditar(d('preparacao'), 'vera', 'vereador')).toBe(true);
    expect(podeEditar(d('preparacao'), 'chefe', 'admin')).toBe(true);
    expect(podeEditar(d('preparacao'), 'vitor', 'vereador')).toBe(false);
    expect(podeEditar(d('preparacao'), 'exe', 'executivo')).toBe(false);
  });

  it('depois de enviada: ninguém', () => {
    expect(podeEditar(d('enviada'), 'ana', 'cidadao')).toBe(false);
    expect(podeEditar(d('enviada'), 'chefe', 'admin')).toBe(false);
  });
});

describe('podeExcluir', () => {
  const d = (status: Status) => ({ ...completo, status, autorId: 'ana' }) as Demanda;

  it('só o autor, até o envio', () => {
    expect(podeExcluir(d('rascunho'), 'ana')).toBe(true);
    expect(podeExcluir(d('preparacao'), 'ana')).toBe(true);
    expect(podeExcluir(d('preparacao'), 'vera')).toBe(false);
    expect(podeExcluir(d('enviada'), 'ana')).toBe(false);
  });
});

it('tempoNaEtapa conta a partir da etapa atual', () => {
  const dia = 86_400_000;
  const d = {
    status: 'recebida',
    criadoEm: Timestamp.fromMillis(0),
    recebidaEm: Timestamp.fromMillis(10 * dia),
  } as Demanda;
  expect(tempoNaEtapa(d, 10.5 * dia)).toBe('há menos de 1 dia');
  expect(tempoNaEtapa(d, 11 * dia)).toBe('há 1 dia');
  expect(tempoNaEtapa(d, 15 * dia)).toBe('há 5 dias');
});

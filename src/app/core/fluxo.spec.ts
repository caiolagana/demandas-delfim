import { Status } from './demanda';
import { colunasDe, podeMudarTipo, transicoesDe } from './fluxo';
import { Perfil } from './usuario';

const destinos = (status: Status, uid: string, perfil: Perfil) =>
  transicoesDe({ status, vereadorId: 'vera' }, uid, perfil).map((t) => t.para);

describe('fluxo', () => {
  it('cidadão não move nada', () => {
    for (const s of colunasDe('cidadao')) expect(destinos(s, 'ana', 'cidadao')).toEqual([]);
  });

  it('vereador move só as demandas associadas a ele, em preparação', () => {
    expect(destinos('preparacao', 'vera', 'vereador')).toEqual(['enviada', 'arquivada']);
    expect(destinos('preparacao', 'vitor', 'vereador')).toEqual([]);
    expect(destinos('enviada', 'vera', 'vereador')).toEqual([]);
  });

  it('executivo recebe, executa, entrega e cancela', () => {
    expect(destinos('preparacao', 'exe', 'executivo')).toEqual([]);
    expect(destinos('enviada', 'exe', 'executivo')).toEqual(['recebida', 'cancelada']);
    expect(destinos('recebida', 'exe', 'executivo')).toEqual(['execucao', 'cancelada']);
    expect(destinos('execucao', 'exe', 'executivo')).toEqual(['entregue', 'cancelada']);
    expect(destinos('entregue', 'exe', 'executivo')).toEqual([]);
  });

  it('admin faz as duas partes, mas não move rascunho nem demanda encerrada', () => {
    expect(destinos('preparacao', 'chefe', 'admin')).toEqual(['enviada', 'arquivada']);
    expect(destinos('execucao', 'chefe', 'admin')).toEqual(['entregue', 'cancelada']);
    for (const s of ['rascunho', 'entregue', 'arquivada', 'cancelada'] as Status[]) {
      expect(destinos(s, 'chefe', 'admin')).toEqual([]);
    }
  });

  it('o tipo muda só em Enviada e Recebida', () => {
    const pode = (status: Status, p: Perfil) => podeMudarTipo({ status, vereadorId: null }, p);
    expect(pode('enviada', 'executivo') && pode('recebida', 'admin')).toBe(true);
    expect(pode('execucao', 'executivo') || pode('enviada', 'vereador')).toBe(false);
  });
});

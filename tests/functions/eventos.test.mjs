import assert from 'node:assert/strict';
import { test } from 'node:test';
import { anoDe, eventosDe, formatarProtocolo } from '../../functions/eventos.js';

const d = (extra) => ({
  status: 'preparacao',
  descricao: 'a',
  tipoId: 'obras',
  bairroId: 'b',
  vereadorId: 'v',
  vereadorNome: 'V',
  fotos: [],
  ...extra,
});

test('rascunho não gera histórico', () => {
  assert.deepEqual(eventosDe(undefined, d({ status: 'rascunho' })), []);
  assert.deepEqual(
    eventosDe(d({ status: 'rascunho' }), d({ status: 'rascunho', descricao: 'b' })),
    [],
  );
});

test('registro gera só a mudança de status', () =>
  assert.deepEqual(eventosDe(d({ status: 'rascunho', tipoId: null }), d()), [
    { acao: 'status', de: 'rascunho', para: 'preparacao' },
  ]));

test('cancelamento leva o motivo', () =>
  assert.deepEqual(
    eventosDe(d({ status: 'enviada' }), d({ status: 'cancelada', motivoCancelamento: 'm' })),
    [{ acao: 'status', de: 'enviada', para: 'cancelada', motivo: 'm' }],
  ));

test('receber mudando o tipo gera os dois eventos', () =>
  assert.deepEqual(eventosDe(d({ status: 'enviada' }), d({ status: 'recebida', tipoId: 'agua' })), [
    { acao: 'status', de: 'enviada', para: 'recebida' },
    { acao: 'tipo', de: 'obras', para: 'agua' },
  ]));

test('edição lista os campos; o protocolo sozinho não gera nada', () => {
  assert.deepEqual(eventosDe(d(), d({ descricao: 'b', fotos: [1] })), [
    { acao: 'edicao', campos: ['descricao', 'fotos'] },
  ]);
  assert.deepEqual(eventosDe(d(), d({ protocolo: '2027-0001' })), []);
});

test('o ano do protocolo segue o horário de Brasília', () => {
  assert.equal(anoDe(new Date('2027-01-01T02:00:00Z')), '2026');
  assert.equal(anoDe(new Date('2027-01-01T03:00:00Z')), '2027');
  assert.equal(formatarProtocolo('2027', 42), '2027-0042');
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { avisosDe, mensagem } from '../../functions/avisos.js';

const d = (status, extra) => ({
  status,
  descricao: 'Buraco',
  protocolo: '2027-0001',
  autorId: 'ana',
  vereadorId: 'vera',
  atualizadoPor: 'exe',
  ...extra,
});
const quem = (antes, depois) =>
  avisosDe(antes, depois).map((a) => (a.executivos ? 'executivos' : a.uids.join()));

test('registro avisa o vereador, menos se for dele mesmo', () => {
  assert.deepEqual(quem(d('rascunho'), d('preparacao', { atualizadoPor: 'ana' })), ['vera']);
  const propria = { autorId: 'vera', atualizadoPor: 'vera' };
  assert.deepEqual(quem(d('rascunho', propria), d('preparacao', propria)), []);
});

test('envio avisa o autor e os executivos, não quem enviou', () =>
  assert.deepEqual(quem(d('preparacao'), d('enviada', { atualizadoPor: 'vera' })), [
    'ana',
    'executivos',
  ]));

test('as demais mudanças avisam autor e vereador, sem repetir', () => {
  for (const s of ['recebida', 'execucao', 'entregue', 'cancelada', 'arquivada'])
    assert.deepEqual(quem(d('x'), d(s)), ['ana,vera']);
  assert.deepEqual(quem(d('enviada'), d('recebida', { autorId: 'vera' })), ['vera']);
});

test('trocar o vereador avisa só o novo; editar, rascunho e exclusão não avisam', () => {
  const troca = d('preparacao', { vereadorId: 'vitor', atualizadoPor: 'ana' });
  assert.deepEqual(quem(d('preparacao'), troca), ['vitor']);
  assert.deepEqual(quem(d('preparacao'), d('preparacao', { descricao: 'outra' })), []);
  assert.deepEqual(quem(undefined, d('rascunho')), []);
  assert.deepEqual(quem(d('preparacao'), undefined), []);
});

test('o texto leva protocolo, resumo e motivo, e o toque abre a demanda', () => {
  const [aviso] = avisosDe(
    d('enviada'),
    d('cancelada', { descricao: 'x'.repeat(300), motivoCancelamento: 'Sem verba' }),
  );
  assert.match(aviso.corpo, /^2027-0001 · x{119}…\nMotivo: Sem verba$/);
  const { notification } = mensagem(aviso, 'abc', 't').webpush;
  assert.equal(notification.title, 'Demanda cancelada');
  assert.equal(notification.data.onActionClick.default.url, '/demandas/abc');
});

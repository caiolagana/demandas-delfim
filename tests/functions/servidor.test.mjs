import assert from 'node:assert/strict';
import { test } from 'node:test';
import { setTimeout as espera } from 'node:timers/promises';
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, GeoPoint, getFirestore } from 'firebase-admin/firestore';

initializeApp({ projectId: 'demo-gestao-demandas' });
const db = getFirestore();
const ANO = new Intl.DateTimeFormat('en-US', {
  year: 'numeric',
  timeZone: 'America/Sao_Paulo',
}).format();

/** Repete até a condição valer: as funções rodam depois da gravação. */
async function ate(condicao, oQue) {
  for (let i = 0; i < 150; i++) {
    const r = await condicao();
    if (r) return r;
    await espera(100);
  }
  assert.fail(`não aconteceu: ${oQue}`);
}
const historico = async (id) =>
  (await db.collection(`demandas/${id}/historico`).orderBy('em').get()).docs.map((x) => x.data());
const rascunho = {
  status: 'rascunho',
  descricao: 'x',
  tipoId: 'obras',
  bairroId: 'centro',
  localizacao: new GeoPoint(-22.5, -45.2),
  fotos: [],
  vereadorId: 'vera',
  vereadorNome: 'Vera',
  atualizadoPor: 'ana',
};
const agora = FieldValue.serverTimestamp();
const registro = { status: 'preparacao', registradaEm: agora, atualizadoEm: agora };

test('registros simultâneos recebem protocolos em sequência, sem repetir', async () => {
  await db.doc('usuarios/ana').set({ nome: 'Ana', perfil: 'cidadao', ativo: true });
  const ids = ['a', 'b', 'c', 'd', 'e'];
  await Promise.all(ids.map((id) => db.doc(`demandas/${id}`).set(rascunho)));
  await Promise.all(ids.map((id) => db.doc(`demandas/${id}`).update(registro)));
  const protocolos = await ate(async () => {
    const p = (await db.getAll(...ids.map((id) => db.doc(`demandas/${id}`)))).map((s) =>
      s.get('protocolo'),
    );
    return p.every(Boolean) && p.sort();
  }, 'protocolos');
  assert.deepEqual(
    protocolos,
    [1, 2, 3, 4, 5].map((n) => `${ANO}-000${n}`),
  );
});

test('histórico registra quem fez, e some com a demanda', async () => {
  const ref = db.doc('demandas/h');
  await ref.set(rascunho);
  await ref.update(registro);
  await ate(async () => (await historico('h')).length === 1, 'evento de registro');
  await ref.update({ descricao: 'y', atualizadoEm: agora });
  const h = await ate(async () => {
    const l = await historico('h');
    return l.length === 2 && l;
  }, 'evento de edição');
  assert.deepEqual(
    h.map((e) => [e.acao, e.porNome, e.porPerfil]),
    [
      ['status', 'Ana', 'cidadao'],
      ['edicao', 'Ana', 'cidadao'],
    ],
  );
  await ref.delete();
  await ate(async () => (await historico('h')).length === 0, 'limpeza do histórico');
});

test('mudanças em sequência rápida ficam na ordem certa', async () => {
  const ref = db.doc('demandas/o');
  await ref.set(rascunho);
  await ref.update(registro);
  for (const status of ['enviada', 'recebida', 'execucao', 'entregue']) {
    await ref.update({ status, atualizadoEm: agora });
  }
  const h = await ate(async () => {
    const l = await historico('o');
    return l.length === 5 && l;
  }, 'cinco eventos');
  assert.deepEqual(
    h.map((e) => e.para),
    ['preparacao', 'enviada', 'recebida', 'execucao', 'entregue'],
  );
});

test('a lista pública de vereadores acompanha o cadastro', async () => {
  const usuario = db.doc('usuarios/vera');
  const espelho = db.doc('vereadores/vera');
  await usuario.set({ nome: 'Vera', perfil: 'vereador', ativo: true, telefone: '35999990000' });
  await ate(async () => (await espelho.get()).get('ativo') === true, 'entrar na lista');
  assert.deepEqual((await espelho.get()).data(), { nome: 'Vera', ativo: true });
  await usuario.update({ nome: 'Vera Lima' });
  await ate(async () => (await espelho.get()).get('nome') === 'Vera Lima', 'mudar o nome');
  await usuario.update({ perfil: 'cidadao' });
  await ate(async () => (await espelho.get()).get('ativo') === false, 'sair da lista');
});

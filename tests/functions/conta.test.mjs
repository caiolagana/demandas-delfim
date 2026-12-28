import assert from 'node:assert/strict';
import { test } from 'node:test';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';

const projectId = 'demo-gestao-demandas';
initializeApp({ projectId, storageBucket: `${projectId}.appspot.com` });
const db = getFirestore();
const bucket = getStorage().bucket();

async function criar(uid, perfil) {
  const email = `${uid}@x.com`;
  await getAuth().createUser({ uid, email, password: 'teste1234' });
  await db.doc(`usuarios/${uid}`).set({ nome: uid, email, perfil, ativo: true });
  const r = await fetch(
    `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=x`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password: 'teste1234', returnSecureToken: true }),
    },
  );
  return (await r.json()).idToken;
}
async function excluir(token) {
  const r = await fetch(`http://127.0.0.1:5101/${projectId}/southamerica-east1/excluirConta`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(token && { authorization: `Bearer ${token}` }),
    },
    body: '{"data":null}',
  });
  return (await r.json()).error?.status ?? 'ok';
}
const demanda = (id, dados) =>
  db.doc(`demandas/${id}`).set({ descricao: 'x', fotos: [], ...dados });
const nome = async (caminho, campo) => (await db.doc(caminho).get()).get(campo);

test('excluir a conta de um cidadão apaga os dados e tira o nome das demandas', async () => {
  const token = await criar('caio-teste', 'cidadao');
  const dele = { autorId: 'caio-teste', autorNome: 'caio-teste', autorPerfil: 'cidadao' };
  await Promise.all([
    demanda('ex-rascunho', { ...dele, status: 'rascunho' }),
    demanda('ex-enviada', { ...dele, status: 'enviada', vereadorNome: 'V' }),
    demanda('ex-alheia', { ...dele, autorId: 'outro', autorNome: 'outro', status: 'enviada' }),
    db
      .doc('demandas/ex-enviada/historico/1')
      .set({ porId: 'caio-teste', porNome: 'caio-teste', porPerfil: 'cidadao' }),
    db
      .doc('demandas/ex-enviada/historico/2')
      .set({ porId: 'v', porNome: 'V', porPerfil: 'vereador' }),
    db.doc('usuarios/caio-teste/dispositivos/t').set({}),
    bucket.file('demandas/ex-rascunho/a.jpg').save('a'),
    bucket.file('demandas/ex-enviada/b.jpg').save('b'),
  ]);

  assert.equal(await excluir(null), 'UNAUTHENTICATED');
  assert.equal(await excluir(token), 'ok');

  for (const c of [
    'usuarios/caio-teste',
    'usuarios/caio-teste/dispositivos/t',
    'demandas/ex-rascunho',
  ])
    assert.equal((await db.doc(c).get()).exists, false, c);
  assert.deepEqual(
    (await bucket.getFiles({ prefix: 'demandas/ex-' }))[0].map((f) => f.name),
    ['demandas/ex-enviada/b.jpg'],
  );
  assert.equal(await nome('demandas/ex-enviada', 'autorNome'), 'Conta excluída');
  assert.equal(await nome('demandas/ex-alheia', 'autorNome'), 'outro');
  assert.equal(await nome('demandas/ex-enviada/historico/1', 'porNome'), 'Conta excluída');
  assert.equal(await nome('demandas/ex-enviada/historico/2', 'porNome'), 'V');
  await assert.rejects(getAuth().getUser('caio-teste'), { code: 'auth/user-not-found' });
});

test('atos de vereador mantêm o nome', async () => {
  const token = await criar('vereador-teste', 'vereador');
  await demanda('ex-vereador', {
    autorId: 'vereador-teste',
    autorNome: 'vereador-teste',
    autorPerfil: 'vereador',
    status: 'enviada',
  });
  assert.equal(await excluir(token), 'ok');
  assert.equal(await nome('demandas/ex-vereador', 'autorNome'), 'vereador-teste');
});

test('o único admin ativo não se exclui', async () => {
  const [a, b] = [await criar('admin-a', 'admin'), await criar('admin-b', 'admin')];
  assert.equal(await excluir(a), 'ok');
  assert.equal(await excluir(b), 'FAILED_PRECONDITION');
  assert.equal((await db.doc('usuarios/admin-b').get()).exists, true);
});

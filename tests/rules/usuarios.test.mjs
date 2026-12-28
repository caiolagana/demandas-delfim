import { after, before, beforeEach, test } from 'node:test';
import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';

let ambiente;
const como = (uid) => ambiente.authenticatedContext(uid, { email: `${uid}@x.com` }).firestore();
const novo = (uid, extra = {}) => ({
  nome: uid,
  email: `${uid}@x.com`,
  telefone: '35999990000',
  perfil: 'cidadao',
  ativo: true,
  aceiteTermosEm: serverTimestamp(),
  criadoEm: serverTimestamp(),
  ...extra,
});

before(async () => {
  // Projeto próprio: os arquivos de teste rodam em paralelo e este limpa o banco.
  ambiente = await initializeTestEnvironment({
    projectId: 'demo-usuarios',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});
after(() => ambiente?.cleanup());

beforeEach(async () => {
  await ambiente.clearFirestore();
  await ambiente.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    await setDoc(doc(db, 'usuarios/ana'), novo('ana'));
    await setDoc(doc(db, 'usuarios/vera'), novo('vera', { perfil: 'vereador' }));
    await setDoc(doc(db, 'usuarios/exe'), novo('exe', { perfil: 'executivo' }));
    await setDoc(doc(db, 'usuarios/chefe'), novo('chefe', { perfil: 'admin' }));
    await setDoc(doc(db, 'usuarios/inativo'), novo('inativo', { perfil: 'admin', ativo: false }));
  });
});

test('cadastro válido nasce cidadão', () =>
  assertSucceeds(setDoc(doc(como('bia'), 'usuarios/bia'), novo('bia'))));

for (const [caso, extra] of Object.entries({
  'como vereador': { perfil: 'vereador' },
  'como executivo': { perfil: 'executivo' },
  'como admin': { perfil: 'admin' },
  'com e-mail de outra pessoa': { email: 'ana@x.com' },
  'com nome vazio': { nome: '' },
  'com telefone inválido': { telefone: '123' },
  'com campo extra': { vip: true },
  'com data de aceite forjada': { aceiteTermosEm: new Date(2020, 0, 1) },
})) {
  test(`recusa cadastro ${caso}`, () =>
    assertFails(setDoc(doc(como('bia'), 'usuarios/bia'), novo('bia', extra))));
}

test('recusa cadastro no lugar de outra pessoa e de visitante', async () => {
  await assertFails(setDoc(doc(como('bia'), 'usuarios/carla'), novo('bia')));
  await assertFails(
    setDoc(doc(ambiente.unauthenticatedContext().firestore(), 'usuarios/bia'), novo('bia')),
  );
});

test('o usuário lê o próprio cadastro, mesmo desativado, e só ele', async () => {
  await assertSucceeds(getDoc(doc(como('ana'), 'usuarios/ana')));
  await assertSucceeds(getDoc(doc(como('inativo'), 'usuarios/inativo')));
  for (const uid of ['vera', 'exe', 'inativo'])
    await assertFails(getDoc(doc(como(uid), 'usuarios/ana')));
});

test('só admin ativo lista usuários', async () => {
  await assertSucceeds(getDocs(collection(como('chefe'), 'usuarios')));
  for (const uid of ['ana', 'vera', 'exe', 'inativo']) {
    await assertFails(getDocs(collection(como(uid), 'usuarios')));
  }
});

test('o usuário altera nome e telefone, e nada mais', async () => {
  const ana = doc(como('ana'), 'usuarios/ana');
  await assertSucceeds(updateDoc(ana, { nome: 'Ana Maria', telefone: '3533334444' }));
  await assertFails(updateDoc(ana, { perfil: 'admin' }));
  await assertFails(updateDoc(ana, { email: 'outro@x.com' }));
  await assertFails(updateDoc(ana, { nome: '' }));
  await assertFails(updateDoc(doc(como('ana'), 'usuarios/vera'), { nome: 'x' }));
});

test('desativado não altera nada nem se reativa', async () => {
  const db = como('inativo');
  await assertFails(updateDoc(doc(db, 'usuarios/inativo'), { nome: 'x' }));
  await assertFails(updateDoc(doc(db, 'usuarios/inativo'), { ativo: true }));
  await assertFails(updateDoc(doc(db, 'usuarios/ana'), { perfil: 'admin' }));
});

test('admin muda perfil e acesso de outros, mas não os dados pessoais', async () => {
  const db = como('chefe');
  await assertSucceeds(updateDoc(doc(db, 'usuarios/ana'), { perfil: 'vereador' }));
  await assertSucceeds(updateDoc(doc(db, 'usuarios/ana'), { ativo: false }));
  await assertFails(updateDoc(doc(db, 'usuarios/ana'), { perfil: 'rei' }));
  await assertFails(updateDoc(doc(db, 'usuarios/ana'), { nome: 'x' }));
});

test('admin não se rebaixa nem se desativa', async () => {
  const eu = doc(como('chefe'), 'usuarios/chefe');
  await assertFails(updateDoc(eu, { perfil: 'cidadao' }));
  await assertFails(updateDoc(eu, { ativo: false }));
});

test('vereador e executivo não mudam perfis', async () => {
  for (const uid of ['vera', 'exe']) {
    await assertFails(updateDoc(doc(como(uid), 'usuarios/ana'), { perfil: 'vereador' }));
  }
});

test('ninguém exclui cadastro', async () => {
  await assertFails(deleteDoc(doc(como('ana'), 'usuarios/ana')));
  await assertFails(deleteDoc(doc(como('chefe'), 'usuarios/ana')));
});

test('dispositivos: só o dono grava, lê e apaga', async () => {
  const de = (uid, dono) => doc(como(uid), `usuarios/${dono}/dispositivos/abc:123_-`);
  const dados = { criadoEm: serverTimestamp() };
  await assertSucceeds(setDoc(de('ana', 'ana'), dados));
  await assertSucceeds(setDoc(de('ana', 'ana'), dados));
  await assertFails(setDoc(de('ana', 'ana'), { ...dados, extra: 1 }));
  await assertFails(setDoc(de('ana', 'vera'), dados));
  await assertFails(setDoc(de('inativo', 'inativo'), dados));
  for (const uid of ['vera', 'chefe']) {
    await assertFails(getDoc(de(uid, 'ana')));
    await assertFails(deleteDoc(de(uid, 'ana')));
  }
  await assertSucceeds(deleteDoc(de('ana', 'ana')));
});

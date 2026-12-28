import { after, before, test } from 'node:test';
import { readFileSync } from 'node:fs';
import { assertFails, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { ref, uploadString } from 'firebase/storage';

let ambiente;

before(async () => {
  ambiente = await initializeTestEnvironment({
    projectId: 'demo-gestao-demandas',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
    storage: { rules: readFileSync('storage.rules', 'utf8') },
  });
});

after(() => ambiente?.cleanup());

test('visitante não lê nem grava em coleção sem regra', async () => {
  const db = ambiente.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(db, 'qualquer/1')));
  await assertFails(setDoc(doc(db, 'qualquer/1'), { a: 1 }));
});

test('usuário autenticado não lê nem grava em coleção sem regra', async () => {
  const db = ambiente.authenticatedContext('ana').firestore();
  await assertFails(getDoc(doc(db, 'qualquer/1')));
  await assertFails(setDoc(doc(db, 'qualquer/1'), { a: 1 }));
});

test('usuário autenticado não envia arquivo fora dos caminhos previstos', async () => {
  const storage = ambiente.authenticatedContext('ana').storage();
  await assertFails(uploadString(ref(storage, 'qualquer.txt'), 'x'));
});

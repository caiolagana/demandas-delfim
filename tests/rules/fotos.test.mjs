import { after, before, test } from 'node:test';
import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import { deleteObject, getBytes, listAll, ref, uploadBytes } from 'firebase/storage';
import { TODOS, VISIBILIDADE, semear } from './apoio-demandas.mjs';

let ambiente;
const JPG = { contentType: 'image/jpeg' };
const como = (uid) => ambiente.authenticatedContext(uid).storage();
const envia = (uid, caminho, bytes = 10, meta = JPG) =>
  uploadBytes(ref(como(uid), caminho), new Uint8Array(bytes), meta);

before(async () => {
  // As regras do Storage consultam o Firestore do projeto do emulador: tem de ser este id.
  ambiente = await initializeTestEnvironment({
    projectId: 'demo-gestao-demandas',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
    storage: { rules: readFileSync('storage.rules', 'utf8') },
  });
  await semear(ambiente);
  await ambiente.withSecurityRulesDisabled(async (c) => {
    for (const s of Object.keys(VISIBILIDADE)) {
      await uploadBytes(ref(c.storage(), `demandas/${s}/f.jpg`), new Uint8Array(10), JPG);
    }
  });
});
after(() => ambiente?.cleanup());

test('a foto é vista por quem vê a demanda', async () => {
  for (const [s, quem] of Object.entries(VISIBILIDADE)) {
    for (const uid of TODOS) {
      await (quem.includes(uid) ? assertSucceeds : assertFails)(
        getBytes(ref(como(uid), `demandas/${s}/f.jpg`)),
      );
    }
  }
  await assertFails(
    getBytes(ref(ambiente.unauthenticatedContext().storage(), 'demandas/enviada/f.jpg')),
  );
  await assertFails(listAll(ref(como('chefe'), 'demandas/enviada')));
});

test('envia e apaga quem pode editar a demanda', async () => {
  const pode = {
    rascunho: ['ana'],
    preparacao: ['ana', 'vera', 'chefe'],
    enviada: [],
    arquivada: [],
  };
  for (const [s, quem] of Object.entries(pode)) {
    for (const uid of TODOS) {
      const checa = quem.includes(uid) ? assertSucceeds : assertFails;
      await checa(envia(uid, `demandas/${s}/${uid}.jpg`));
      if (quem.includes(uid))
        await assertSucceeds(deleteObject(ref(como(uid), `demandas/${s}/${uid}.jpg`)));
      else await assertFails(deleteObject(ref(como(uid), `demandas/${s}/f.jpg`)));
    }
  }
});

test('recusa outro formato, arquivo grande, sobrescrita e demanda inexistente', async () => {
  await assertFails(envia('ana', 'demandas/rascunho/a.png', 10, { contentType: 'image/png' }));
  await assertFails(envia('ana', 'demandas/rascunho/a.jpg', 10, { contentType: 'text/html' }));
  await assertFails(envia('ana', 'demandas/rascunho/a.jpg', 2 * 1024 * 1024 + 1));
  await assertFails(envia('ana', 'demandas/rascunho/f.jpg'));
  await assertFails(envia('ana', 'demandas/nao-existe/a.jpg'));
});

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
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { TODOS, VISIBILIDADE, demanda, semear } from './apoio-demandas.mjs';

let ambiente;
const como = (uid, email_verified = true) =>
  ambiente.authenticatedContext(uid, { email: `${uid}@x.com`, email_verified }).firestore();
const ref = (uid, id) => doc(como(uid), 'demandas', id);
const rascunho = (extra) => demanda({ status: 'rascunho', ...extra });
/** Atualização com o carimbo exigido. */
const muda = (uid, id, dados) =>
  updateDoc(ref(uid, id), { ...dados, atualizadoEm: serverTimestamp(), atualizadoPor: uid });
const registro = { status: 'preparacao', registradaEm: serverTimestamp() };

before(async () => {
  ambiente = await initializeTestEnvironment({
    projectId: 'demo-demandas',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});
after(() => ambiente?.cleanup());
beforeEach(async () => {
  await ambiente.clearFirestore();
  await semear(ambiente);
});

for (const [status, quem] of Object.entries(VISIBILIDADE)) {
  test(`leitura em ${status}: ${quem.join(', ')}`, async () => {
    for (const uid of TODOS) {
      await (quem.includes(uid) ? assertSucceeds : assertFails)(getDoc(ref(uid, status)));
    }
    await assertFails(
      getDoc(doc(ambiente.unauthenticatedContext().firestore(), 'demandas', status)),
    );
  });
}

test('cada um lista as próprias; listar tudo é recusado', async () => {
  const minhas = (uid, autor) =>
    getDocs(
      query(
        collection(como(uid), 'demandas'),
        where('autorId', '==', autor),
        orderBy('atualizadoEm', 'desc'),
      ),
    );
  const { size } = await assertSucceeds(minhas('ana', 'ana'));
  if (size !== 8) throw new Error(`esperava 8, veio ${size}`);
  await assertFails(minhas('bia', 'ana'));
  await assertFails(getDocs(collection(como('bia'), 'demandas')));
});

test('cria rascunho só com descrição e bairro; executivo e desativado não criam', async () => {
  const vazio = (uid, extra) =>
    rascunho({
      autorId: uid,
      autorNome: uid,
      atualizadoPor: uid,
      tipoId: null,
      localizacao: null,
      vereadorId: null,
      vereadorNome: null,
      ...extra,
    });
  await assertSucceeds(setDoc(ref('bia', 'n1'), vazio('bia')));
  await assertSucceeds(
    setDoc(
      ref('vera', 'n2'),
      vazio('vera', { autorPerfil: 'vereador', vereadorId: 'vera', vereadorNome: 'vera' }),
    ),
  );
  await assertFails(setDoc(ref('vera', 'n3'), vazio('vera', { autorPerfil: 'vereador' })));
  await assertFails(setDoc(ref('exe', 'n4'), vazio('exe', { autorPerfil: 'executivo' })));
  await assertFails(setDoc(ref('inativo', 'n5'), vazio('inativo')));
});

for (const [caso, extra] of Object.entries({
  'sem descrição': { descricao: '  ' },
  'sem bairro': { bairroId: null },
  'já registrada': { status: 'preparacao' },
  'em nome de outro': { autorId: 'bia' },
  'com nome falso': { autorNome: 'Prefeito' },
  'com perfil falso': { autorPerfil: 'vereador', vereadorId: 'ana' },
  'com protocolo': { protocolo: '2027-0001' },
  'com data forjada': { criadoEm: new Date(2020, 0, 1) },
  'com descrição longa demais': { descricao: 'x'.repeat(2001) },
  'com foto de outra demanda': {
    fotos: [{ caminho: 'demandas/enviada/a.jpg', largura: 1, altura: 1 }],
  },
  'com 7 fotos': {
    fotos: Array(7).fill({ caminho: 'demandas/nova/a.jpg', largura: 1, altura: 1 }),
  },
})) {
  test(`recusa criar ${caso}`, () => assertFails(setDoc(ref('ana', 'nova'), rascunho(extra))));
}

test('aceita foto da própria demanda', () =>
  assertSucceeds(
    setDoc(
      ref('ana', 'nova'),
      rascunho({ fotos: [{ caminho: 'demandas/nova/a-1.jpg', largura: 10, altura: 10 }] }),
    ),
  ));

test('só o autor salva e exclui o rascunho', async () => {
  await assertSucceeds(muda('ana', 'rascunho', { descricao: 'y', tipoId: null }));
  await assertFails(muda('ana', 'rascunho', { descricao: '' }));
  await assertFails(muda('ana', 'rascunho', { bairroId: null }));
  for (const uid of ['bia', 'vera', 'chefe']) {
    await assertFails(muda(uid, 'rascunho', { descricao: 'x' }));
    await assertFails(deleteDoc(ref(uid, 'rascunho')));
  }
  await assertSucceeds(deleteDoc(ref('ana', 'rascunho')));
});

test('em preparação, só o autor exclui: nem o vereador associado, nem o admin', async () => {
  for (const uid of ['vera', 'chefe', 'bia', 'vitor', 'exe'])
    await assertFails(deleteDoc(ref(uid, 'preparacao')));
  await assertSucceeds(deleteDoc(ref('ana', 'preparacao')));
});

test('depois do envio, ninguém exclui', async () => {
  for (const s of ['enviada', 'recebida', 'execucao', 'entregue', 'arquivada', 'cancelada']) {
    for (const uid of ['ana', 'vera', 'exe', 'chefe']) await assertFails(deleteDoc(ref(uid, s)));
  }
});

test('o autor registra um rascunho completo, sem foto', () =>
  assertSucceeds(muda('ana', 'rascunho', registro)));

for (const [campo, valor] of Object.entries({
  descricao: '   ',
  tipoId: null,
  bairroId: null,
  localizacao: null,
  vereadorId: null,
})) {
  test(`não registra sem ${campo}`, () =>
    assertFails(muda('ana', 'rascunho', { ...registro, [campo]: valor })));
}

test('não registra com valor inexistente, e-mail não verificado ou sendo outra pessoa', async () => {
  await assertFails(muda('ana', 'rascunho', { ...registro, tipoId: 'inventado' }));
  await assertFails(muda('ana', 'rascunho', { ...registro, bairroId: 'inventado' }));
  await assertFails(
    muda('ana', 'rascunho', { ...registro, vereadorId: 'antigo', vereadorNome: 'antigo' }),
  );
  await assertFails(
    muda('ana', 'rascunho', { ...registro, vereadorId: 'bia', vereadorNome: 'bia' }),
  );
  await assertFails(muda('ana', 'rascunho', { ...registro, vereadorNome: 'Outro nome' }));
  await assertFails(muda('ana', 'rascunho', { ...registro, registradaEm: new Date(2020, 0, 1) }));
  await assertFails(
    updateDoc(doc(como('ana', false), 'demandas/rascunho'), {
      ...registro,
      atualizadoEm: serverTimestamp(),
      atualizadoPor: 'ana',
    }),
  );
  await assertFails(muda('vera', 'rascunho', registro));
});

test('em preparação editam autor, vereador associado e admin', async () => {
  for (const uid of ['ana', 'vera', 'chefe'])
    await assertSucceeds(muda(uid, 'preparacao', { descricao: uid }));
  for (const uid of ['bia', 'vitor', 'exe'])
    await assertFails(muda(uid, 'preparacao', { descricao: uid }));
});

test('em preparação não esvazia campos, não volta a rascunho nem troca o autor', async () => {
  await assertFails(muda('ana', 'preparacao', { descricao: '' }));
  await assertFails(muda('ana', 'preparacao', { localizacao: null }));
  await assertFails(muda('ana', 'preparacao', { status: 'rascunho' }));
  await assertFails(muda('ana', 'preparacao', { autorNome: 'x' }));
});

test('autor e admin trocam o vereador; o associado não repassa', async () => {
  const outro = { vereadorId: 'vitor', vereadorNome: 'vitor' };
  await assertFails(muda('vera', 'preparacao', outro));
  await assertSucceeds(muda('ana', 'preparacao', outro));
  await assertSucceeds(muda('chefe', 'preparacao', { vereadorId: 'vera', vereadorNome: 'vera' }));
});

test('depois de enviada, ninguém altera o conteúdo', async () => {
  for (const s of ['enviada', 'recebida', 'execucao', 'entregue', 'arquivada', 'cancelada']) {
    for (const uid of ['ana', 'vera', 'exe', 'chefe'])
      await assertFails(muda(uid, s, { descricao: 'x' }));
  }
});

test('exige o carimbo de quem alterou', () =>
  assertFails(updateDoc(ref('ana', 'rascunho'), { descricao: 'x' })));

test('listas: autenticado lê; só o admin grava', async () => {
  const item = { nome: 'Iluminação', ordem: 5, ativo: true };
  for (const l of ['tipos', 'bairros']) {
    await assertSucceeds(getDocs(collection(como('ana'), l)));
    await assertFails(getDocs(collection(ambiente.unauthenticatedContext().firestore(), l)));
    for (const uid of ['ana', 'vera', 'exe', 'inativo'])
      await assertFails(setDoc(doc(como(uid), l, 'novo'), item));
    const novo = doc(como('chefe'), l, 'novo');
    await assertSucceeds(setDoc(novo, item));
    await assertSucceeds(updateDoc(novo, { ativo: false }));
    await assertFails(updateDoc(novo, { nome: ' ' }));
    await assertFails(updateDoc(novo, { cor: 'azul' }));
    await assertFails(deleteDoc(novo));
  }
  await assertSucceeds(getDocs(collection(como('ana'), 'vereadores')));
  await assertFails(setDoc(doc(como('chefe'), 'vereadores/novo'), { nome: 'x', ativo: true }));
});

test('o tipo "outro" não pode ser alterado', async () => {
  await ambiente.withSecurityRulesDisabled((c) =>
    setDoc(doc(c.firestore(), 'tipos/outro'), { nome: 'Outro', ordem: 9999, ativo: true }),
  );
  await assertFails(updateDoc(doc(como('chefe'), 'tipos/outro'), { ativo: false }));
});

test('a demanda segue com o vereador que saiu: ninguém envia até trocar o vereador', async () => {
  await ambiente.withSecurityRulesDisabled(async (c) => {
    await updateDoc(doc(c.firestore(), 'usuarios/vera'), { ativo: false });
    await updateDoc(doc(c.firestore(), 'vereadores/vera'), { ativo: false });
  });
  await assertSucceeds(muda('ana', 'preparacao', { descricao: 'nova' }));
  const envio = { status: 'enviada', enviadaEm: serverTimestamp() };
  await assertFails(muda('vera', 'preparacao', envio));
  await assertFails(muda('vitor', 'preparacao', envio));
  await assertFails(muda('chefe', 'preparacao', envio));
  await assertSucceeds(muda('chefe', 'preparacao', { vereadorId: 'vitor', vereadorNome: 'vitor' }));
  await assertSucceeds(muda('vitor', 'preparacao', envio));
});

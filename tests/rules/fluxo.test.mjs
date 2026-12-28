import { after, before, beforeEach, test } from 'node:test';
import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { TRANSICOES, podeMudarTipo, transicoesDe } from '../../src/app/core/fluxo.ts';
import { TODOS, VISIBILIDADE, demanda, semear } from './apoio-demandas.mjs';

const PERFIL = {
  ana: 'cidadao',
  bia: 'cidadao',
  vera: 'vereador',
  vitor: 'vereador',
  exe: 'executivo',
  chefe: 'admin',
};
const STATUS = Object.keys(VISIBILIDADE);
let ambiente;
const como = (uid) => ambiente.authenticatedContext(uid, { email_verified: true }).firestore();
const muda = (uid, id, dados) =>
  updateDoc(doc(como(uid), 'demandas', id), {
    ...dados,
    atualizadoEm: serverTimestamp(),
    atualizadoPor: uid,
  });
const dados = (t) => ({
  status: t.para,
  [t.data]: serverTimestamp(),
  ...(t.motivo && { [t.motivo]: 'Duplicada' }),
});
const repor = (id) =>
  ambiente.withSecurityRulesDisabled((c) =>
    setDoc(doc(c.firestore(), 'demandas', id), demanda({ status: id })),
  );

before(async () => {
  ambiente = await initializeTestEnvironment({
    projectId: 'demo-fluxo',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});
after(() => ambiente?.cleanup());
beforeEach(async () => {
  await ambiente.clearFirestore();
  await semear(ambiente);
  await ambiente.withSecurityRulesDisabled(async (c) => {
    await setDoc(doc(c.firestore(), 'tipos/agua'), { nome: 'Água', ativo: true });
    await setDoc(doc(c.firestore(), 'tipos/velho'), { nome: 'Velho', ativo: false });
    for (const s of STATUS)
      await setDoc(doc(c.firestore(), `demandas/${s}/historico/1`), { acao: 'status' });
  });
});

for (const t of TRANSICOES) {
  test(`mover para ${t.para}: as regras coincidem com fluxo.ts, em todo status e perfil`, async () => {
    for (const status of STATUS) {
      for (const uid of TODOS) {
        const pode =
          uid !== 'inativo' &&
          transicoesDe({ status, vereadorId: 'vera' }, uid, PERFIL[uid]).includes(t);
        await (pode ? assertSucceeds : assertFails)(muda(uid, status, dados(t)));
        if (pode) await repor(status);
      }
    }
  });
}

test('arquivar e cancelar exigem motivo', async () => {
  for (const [uid, id, para] of [
    ['vera', 'preparacao', 'arquivada'],
    ['exe', 'enviada', 'cancelada'],
  ]) {
    const t = TRANSICOES.find((x) => x.para === para);
    await assertFails(muda(uid, id, { ...dados(t), [t.motivo]: '  ' }));
    await assertFails(muda(uid, id, { ...dados(t), [t.motivo]: 'x'.repeat(501) }));
    await assertFails(muda(uid, id, { status: para, [t.data]: serverTimestamp() }));
  }
});

test('mover não altera o conteúdo nem aceita data forjada', async () => {
  const [envio] = TRANSICOES;
  await assertFails(muda('vera', 'preparacao', { ...dados(envio), descricao: 'outra' }));
  await assertFails(
    muda('vera', 'preparacao', { ...dados(envio), enviadaEm: new Date(2020, 0, 1) }),
  );
  await assertFails(muda('vera', 'preparacao', { ...dados(envio), protocolo: '1' }));
});

test('mudar o tipo: as regras coincidem com fluxo.ts', async () => {
  for (const status of STATUS.filter((s) => s !== 'rascunho' && s !== 'preparacao')) {
    for (const uid of TODOS) {
      const pode = uid !== 'inativo' && podeMudarTipo({ status }, PERFIL[uid]);
      await (pode ? assertSucceeds : assertFails)(muda(uid, status, { tipoId: 'agua' }));
      if (pode) await repor(status);
    }
  }
  await assertFails(muda('exe', 'enviada', { tipoId: 'velho' }));
  await assertFails(muda('exe', 'enviada', { tipoId: 'inventado' }));
});

test('receber já trocando o tipo; as outras etapas não trocam', async () => {
  const [receber, executar] = ['recebida', 'execucao'].map((p) =>
    TRANSICOES.find((t) => t.para === p),
  );
  await assertSucceeds(muda('exe', 'enviada', { ...dados(receber), tipoId: 'agua' }));
  await assertFails(muda('exe', 'recebida', { ...dados(executar), tipoId: 'agua' }));
});

test('o histórico segue a visibilidade da demanda e ninguém o escreve', async () => {
  for (const [status, quem] of Object.entries(VISIBILIDADE)) {
    for (const uid of TODOS) {
      const h = collection(como(uid), `demandas/${status}/historico`);
      await (quem.includes(uid) ? assertSucceeds : assertFails)(getDocs(h));
    }
  }
  await assertFails(setDoc(doc(como('chefe'), 'demandas/enviada/historico/x'), { acao: 'x' }));
});

test('consultas do board por perfil', async () => {
  const lista = (uid, ...filtros) => getDocs(query(collection(como(uid), 'demandas'), ...filtros));
  const status = (s) => where('status', '==', s);
  const desde = (campo) => where(campo, '>=', new Date(2020, 0, 1));
  for (const uid of ['ana', 'bia', 'vera', 'exe', 'chefe']) {
    await assertSucceeds(
      lista(uid, where('status', 'in', ['preparacao', 'enviada', 'recebida', 'execucao'])),
    );
    await assertSucceeds(lista(uid, status('entregue'), desde('entregueEm')));
    for (const s of ['rascunho', 'arquivada', 'cancelada']) {
      await assertSucceeds(lista(uid, status(s), where('autorId', '==', uid)));
    }
  }
  await assertSucceeds(lista('vera', status('cancelada'), where('vereadorId', '==', 'vera')));
  for (const uid of ['vera', 'chefe'])
    await assertSucceeds(lista(uid, status('arquivada'), desde('arquivadaEm')));
  for (const uid of ['exe', 'chefe'])
    await assertSucceeds(lista(uid, status('cancelada'), desde('canceladaEm')));
  for (const uid of ['ana', 'exe'])
    await assertFails(lista(uid, status('arquivada'), desde('arquivadaEm')));
  for (const uid of ['ana', 'vera'])
    await assertFails(lista(uid, status('cancelada'), desde('canceladaEm')));
});

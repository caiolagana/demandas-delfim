import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { Timestamp, getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { getStorage } from 'firebase-admin/storage';
import { setGlobalOptions } from 'firebase-functions/v2';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { avisosDe, mensagem } from './avisos.js';
import { anoDe, eventosDe, formatarProtocolo } from './eventos.js';

initializeApp();
// Mesma região do banco; o limite de instâncias também limita o custo.
setGlobalOptions({ region: 'southamerica-east1', maxInstances: 5 });
const db = getFirestore();

const CONTA_EXCLUIDA = 'Conta excluída';

// retry: a entrega pode se repetir. Por isso cada passo abaixo pode rodar duas vezes sem duplicar nada.
export const aoGravarDemanda = onDocumentWritten(
  { document: 'demandas/{id}', retry: true },
  async (evento) => {
    const { before, after } = evento.data;
    if (!after.exists) {
      // Excluir a demanda não exclui a subcoleção.
      await db.recursiveDelete(before.ref.collection('historico'));
      return;
    }
    const antes = before.data();
    const depois = after.data();
    if (antes?.status === 'rascunho' && depois.status !== 'rascunho') await numerar(after.ref);

    const eventos = eventosDe(antes, depois);
    if (!eventos.length) return;
    const autor = await db.doc(`usuarios/${depois.atualizadoPor}`).get();
    const comum = {
      porId: depois.atualizadoPor,
      porNome: autor.get('nome') ?? CONTA_EXCLUIDA,
      porPerfil: autor.get('perfil') ?? '',
      // A hora da gravação, não a do evento: eventos próximos podem ser processados fora de ordem.
      em: depois.atualizadoEm ?? Timestamp.fromDate(new Date(evento.time)),
    };
    const lote = db.batch();
    eventos.forEach((e, i) =>
      lote.set(after.ref.collection('historico').doc(`${evento.id}-${i}`), { ...e, ...comum }),
    );
    await lote.commit();

    const avisos = avisosDe(antes, depois);
    // Uma falha aqui não refaz o resto: o aviso é um complemento do que o app já mostra.
    await avisar(avisos, after.ref.id, evento.id).catch((e) => console.error('[avisos]', e));
  },
);

async function avisar(avisos, demandaId, tag) {
  for (const aviso of avisos) {
    const usuarios = aviso.executivos
      ? (
          await db
            .collection('usuarios')
            .where('perfil', '==', 'executivo')
            .where('ativo', '==', true)
            .get()
        ).docs
      : (await db.getAll(...aviso.uids.map((u) => db.doc(`usuarios/${u}`)))).filter((u) =>
          u.get('ativo'),
        );
    if (process.env.FUNCTIONS_EMULATOR) {
      // Não há envio real nos emuladores: o aviso aparece no terminal.
      for (const u of usuarios)
        console.log(`[aviso] ${u.get('nome')}: ${aviso.titulo} (${aviso.corpo})`);
      continue;
    }
    const aparelhos = (
      await Promise.all(usuarios.map((u) => u.ref.collection('dispositivos').get()))
    ).flatMap((s) => s.docs);
    // 500 é o limite por envio.
    for (let i = 0; i < aparelhos.length; i += 500) {
      const grupo = aparelhos.slice(i, i + 500);
      const { responses } = await getMessaging().sendEachForMulticast({
        tokens: grupo.map((a) => a.id),
        ...mensagem(aviso, demandaId, tag),
      });
      // Aparelhos que desinstalaram o app ou retiraram a permissão.
      await Promise.all(
        responses.map((r, j) =>
          r.error?.code === 'messaging/registration-token-not-registered'
            ? grupo[j].ref.delete()
            : r.error && console.warn('[avisos]', r.error.code),
        ),
      );
    }
  }
}

/** Atribui o protocolo, em sequência por ano. */
async function numerar(ref) {
  await db.runTransaction(async (t) => {
    const demanda = await t.get(ref);
    if (!demanda.exists || demanda.get('protocolo')) return;
    const ano = anoDe(demanda.get('registradaEm').toDate());
    const contador = db.doc(`contadores/${ano}`);
    const numero = ((await t.get(contador)).get('ultimo') ?? 0) + 1;
    t.set(contador, { ultimo: numero });
    t.update(ref, { protocolo: formatarProtocolo(ano, numero) });
  });
}

/** Mantém vereadores/{uid}, a lista pública de nomes, igual ao cadastro. */
export const aoGravarUsuario = onDocumentWritten(
  { document: 'usuarios/{uid}', retry: true },
  async (evento) => {
    const ref = db.doc(`vereadores/${evento.params.uid}`);
    await db.runTransaction(async (t) => {
      // Lê de novo: os eventos podem chegar fora de ordem.
      const [usuario, espelho] = await t.getAll(evento.data.after.ref, ref);
      if (usuario.get('perfil') === 'vereador') {
        t.set(ref, { nome: usuario.get('nome'), ativo: usuario.get('ativo') });
      } else if (espelho.exists) {
        t.update(ref, { ativo: false });
      }
    });
  },
);

/**
 * Exclui a conta de quem chama. Pode ser repetida se falhar no meio: a conta de acesso é a última
 * a sair. O que a pessoa fez como cidadã perde o nome; atos de cargo público (vereador, executivo,
 * admin) o mantêm, pois são registro da administração.
 */
export const excluirConta = onCall(async ({ auth }) => {
  if (!auth) throw new HttpsError('unauthenticated', 'Sem login.');
  // O app pede a senha de novo antes de chamar.
  if (Date.now() / 1000 - auth.token.auth_time > 300) {
    throw new HttpsError('unauthenticated', 'Login antigo.');
  }
  const { uid } = auth;
  const usuario = db.doc(`usuarios/${uid}`);

  const admins = await db
    .collection('usuarios')
    .where('perfil', '==', 'admin')
    .where('ativo', '==', true)
    .get();
  if (admins.size === 1 && admins.docs[0].id === uid) {
    throw new HttpsError('failed-precondition', 'Único admin.');
  }

  const [demandas, historico] = await Promise.all([
    db.collection('demandas').where('autorId', '==', uid).get(),
    db.collectionGroup('historico').where('porId', '==', uid).get(),
  ]);
  const rascunhos = demandas.docs.filter((d) => d.get('status') === 'rascunho');
  await Promise.all(
    rascunhos.map((d) =>
      getStorage()
        .bucket()
        .deleteFiles({ prefix: `demandas/${d.id}/` }),
    ),
  );
  const escritor = db.bulkWriter();
  const gravacoes = [
    ...rascunhos.map((d) => escritor.delete(d.ref)),
    ...demandas.docs
      .filter((d) => d.get('status') !== 'rascunho' && d.get('autorPerfil') === 'cidadao')
      .map((d) => escritor.update(d.ref, { autorNome: CONTA_EXCLUIDA })),
    ...historico.docs
      .filter((h) => h.get('porPerfil') === 'cidadao')
      .map((h) => escritor.update(h.ref, { porNome: CONTA_EXCLUIDA })),
  ];
  await escritor.close();
  await Promise.all(gravacoes);

  await db.recursiveDelete(usuario);
  await getAuth().deleteUser(uid);
});

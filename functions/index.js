import { initializeApp } from 'firebase-admin/app';
import { Timestamp, getFirestore } from 'firebase-admin/firestore';
import { setGlobalOptions } from 'firebase-functions/v2';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { anoDe, eventosDe, formatarProtocolo } from './eventos.js';

initializeApp();
// Mesma região do banco; o limite de instâncias também limita o custo.
setGlobalOptions({ region: 'southamerica-east1', maxInstances: 5 });
const db = getFirestore();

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
      porNome: autor.get('nome') ?? '',
      porPerfil: autor.get('perfil') ?? '',
      // A hora da gravação, não a do evento: eventos próximos podem ser processados fora de ordem.
      em: depois.atualizadoEm ?? Timestamp.fromDate(new Date(evento.time)),
    };
    const lote = db.batch();
    eventos.forEach((e, i) =>
      lote.set(after.ref.collection('historico').doc(`${evento.id}-${i}`), { ...e, ...comum }),
    );
    await lote.commit();
  },
);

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

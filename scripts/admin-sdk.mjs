import { readFileSync } from 'node:fs';
import { applicationDefault, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

/** Conecta aos emuladores, ou ao projeto real quando `producao` é true. */
export function conectar(producao) {
  const projectId = JSON.parse(readFileSync('.firebaserc', 'utf8')).projects.default;
  if (producao) {
    if (projectId.startsWith('demo-')) throw new Error('Configure o projeto real em .firebaserc.');
    delete process.env.FIRESTORE_EMULATOR_HOST;
    delete process.env.FIREBASE_AUTH_EMULATOR_HOST;
    initializeApp({ projectId, credential: applicationDefault() });
  } else {
    process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';
    process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';
    initializeApp({ projectId });
  }
  return { projectId, auth: getAuth(), db: getFirestore() };
}

/** Muda o perfil e mantém vereadores/{uid}, o espelho público, coerente. */
export async function definirPerfil(db, uid, perfil) {
  const usuario = db.doc(`usuarios/${uid}`);
  const espelho = db.doc(`vereadores/${uid}`);
  await db.runTransaction(async (t) => {
    const [u, v] = await t.getAll(usuario, espelho);
    if (!u.exists) throw new Error('Esta conta ainda não completou o cadastro no app.');
    t.update(usuario, { perfil });
    if (perfil === 'vereador') t.set(espelho, { nome: u.get('nome'), ativo: u.get('ativo') });
    else if (v.exists) t.update(espelho, { ativo: false });
  });
}

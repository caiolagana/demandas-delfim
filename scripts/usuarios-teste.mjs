// Cria uma conta de cada perfil e as listas iniciais, somente nos emuladores. Pode ser repetido.
import { FieldValue } from 'firebase-admin/firestore';
import { conectar, definirPerfil } from './admin-sdk.mjs';
import { criarListas } from './listas-iniciais.mjs';

const SENHA = 'teste1234';
try {
  const { auth, db } = conectar(false);
  await criarListas(db);
  for (const perfil of ['cidadao', 'vereador', 'executivo', 'admin']) {
    const email = `${perfil}@teste.com`;
    const conta = await auth
      .getUserByEmail(email)
      .catch(() => auth.createUser({ email, password: SENHA, emailVerified: true }));
    const ref = db.doc(`usuarios/${conta.uid}`);
    if (!(await ref.get()).exists) {
      await ref.set({
        nome: `${perfil[0].toUpperCase()}${perfil.slice(1)} de Teste`,
        email,
        telefone: '35999990000',
        perfil: 'cidadao',
        ativo: true,
        aceiteTermosEm: FieldValue.serverTimestamp(),
        criadoEm: FieldValue.serverTimestamp(),
      });
    }
    await definirPerfil(db, conta.uid, perfil);
    console.log(`${email}  senha: ${SENHA}`);
  }
} catch (e) {
  console.error(e.message);
  process.exit(1);
}

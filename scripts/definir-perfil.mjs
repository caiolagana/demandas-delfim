// Define o perfil de uma conta já cadastrada. Serve para criar o primeiro admin.
// Uso: node scripts/definir-perfil.mjs <email> <perfil> [--producao]
import { conectar, definirPerfil } from './admin-sdk.mjs';

const PERFIS = ['cidadao', 'vereador', 'executivo', 'admin'];
const args = process.argv.slice(2);
const producao = args.includes('--producao');
const [email, perfil] = args.filter((a) => !a.startsWith('--'));

if (!email || !PERFIS.includes(perfil)) {
  console.error(`Uso: definir-perfil <email> <${PERFIS.join('|')}> [--producao]`);
  process.exit(1);
}
try {
  const { projectId, auth, db } = conectar(producao);
  const { uid } = await auth.getUserByEmail(email);
  await definirPerfil(db, uid, perfil);
  console.log(`${email} agora é ${perfil} em ${producao ? projectId : 'emuladores'}.`);
} catch (e) {
  console.error(e.message);
  process.exit(1);
}

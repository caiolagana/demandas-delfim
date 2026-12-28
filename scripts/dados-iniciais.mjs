// Cria os tipos e bairros iniciais. Uso: node scripts/dados-iniciais.mjs [--producao]
import { conectar } from './admin-sdk.mjs';
import { criarListas } from './listas-iniciais.mjs';

try {
  const { db } = conectar(process.argv.includes('--producao'));
  console.log(`${await criarListas(db)} itens criados.`);
} catch (e) {
  console.error(e.message);
  process.exit(1);
}

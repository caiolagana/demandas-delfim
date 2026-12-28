/** Bairros provisórios: trocar pela lista oficial da prefeitura. */
const LISTAS = {
  tipos: { obras: 'Obras', agua: 'Água', lixo: 'Lixo', outro: 'Outro' },
  bairros: { centro: 'Centro', 'zona-rural': 'Zona rural', 'outro-bairro': 'Outro bairro' },
};

/** Cria só o que falta: não desfaz mudanças feitas depois pelo admin. */
export async function criarListas(db) {
  let criados = 0;
  for (const [colecao, itens] of Object.entries(LISTAS)) {
    for (const [i, [id, nome]] of Object.entries(itens).entries()) {
      const ref = db.collection(colecao).doc(id);
      if ((await ref.get()).exists) continue;
      // "Outro" fica sempre por último.
      await ref.create({ nome, ordem: id.startsWith('outro') ? 9999 : i + 1, ativo: true });
      criados++;
    }
  }
  return criados;
}

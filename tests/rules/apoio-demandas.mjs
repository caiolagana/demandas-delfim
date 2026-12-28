import { GeoPoint, doc, serverTimestamp, setDoc } from 'firebase/firestore';

const PERFIS = {
  ana: 'cidadao',
  bia: 'cidadao',
  vera: 'vereador',
  vitor: 'vereador',
  exe: 'executivo',
  chefe: 'admin',
};

export const demanda = (extra = {}) => ({
  status: 'preparacao',
  autorId: 'ana',
  autorNome: 'ana',
  autorPerfil: 'cidadao',
  descricao: 'Buraco na rua',
  tipoId: 'obras',
  bairroId: 'centro',
  localizacao: new GeoPoint(-22.5, -45.28),
  fotos: [],
  vereadorId: 'vera',
  vereadorNome: 'vera',
  criadoEm: serverTimestamp(),
  atualizadoEm: serverTimestamp(),
  atualizadoPor: 'ana',
  ...extra,
});

/** Usuários, listas e uma demanda de Ana (associada a Vera) em cada status. O id é o status. */
export async function semear(ambiente) {
  await ambiente.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    const grava = (caminho, dados) => setDoc(doc(db, caminho), dados);
    await Promise.all([
      ...Object.entries(PERFIS).map(([id, perfil]) =>
        grava(`usuarios/${id}`, { nome: id, perfil, ativo: true }),
      ),
      grava('usuarios/inativo', { nome: 'inativo', perfil: 'cidadao', ativo: false }),
      grava('tipos/obras', { nome: 'Obras', ordem: 1, ativo: true }),
      grava('bairros/centro', { nome: 'Centro', ordem: 1, ativo: true }),
      grava('vereadores/vera', { nome: 'vera', ativo: true }),
      grava('vereadores/vitor', { nome: 'vitor', ativo: true }),
      grava('vereadores/antigo', { nome: 'antigo', ativo: false }),
      ...[
        'rascunho',
        'preparacao',
        'enviada',
        'recebida',
        'execucao',
        'entregue',
        'arquivada',
        'cancelada',
      ].map((status) => grava(`demandas/${status}`, demanda({ status }))),
    ]);
  });
}

/** Quem vê a demanda de Ana, por status. */
export const VISIBILIDADE = {
  rascunho: ['ana'],
  preparacao: ['ana', 'bia', 'vera', 'vitor', 'exe', 'chefe'],
  enviada: ['ana', 'bia', 'vera', 'vitor', 'exe', 'chefe'],
  recebida: ['ana', 'bia', 'vera', 'vitor', 'exe', 'chefe'],
  execucao: ['ana', 'bia', 'vera', 'vitor', 'exe', 'chefe'],
  entregue: ['ana', 'bia', 'vera', 'vitor', 'exe', 'chefe'],
  arquivada: ['ana', 'vera', 'vitor', 'chefe'],
  cancelada: ['ana', 'vera', 'exe', 'chefe'],
};
export const TODOS = [...Object.keys(PERFIS), 'inativo'];

import type { Timestamp } from 'firebase/firestore';

export type Perfil = 'cidadao' | 'vereador' | 'executivo' | 'admin';

export const ROTULO_PERFIL: Record<Perfil, string> = {
  cidadao: 'Cidadão',
  vereador: 'Vereador',
  executivo: 'Executivo',
  admin: 'Administrador',
};

/** Documento usuarios/{uid}. */
export interface Usuario {
  nome: string;
  email: string;
  /** Só dígitos, com DDD. */
  telefone: string;
  perfil: Perfil;
  ativo: boolean;
  aceiteTermosEm: Timestamp;
  criadoEm: Timestamp;
}

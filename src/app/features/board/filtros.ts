import { Demanda, inicioDaEtapa } from '../../core/demanda';

export interface Filtros {
  texto: string;
  tipoId: string;
  bairroId: string;
  vereadorId: string;
}

export const SEM_FILTROS: Filtros = { texto: '', tipoId: '', bairroId: '', vereadorId: '' };

/** Sem acentos nem maiúsculas, para "agua" encontrar "Água". */
const simplificar = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

export function filtrar(demandas: Demanda[], f: Filtros): Demanda[] {
  const texto = simplificar(f.texto.trim());
  return demandas.filter(
    (d) =>
      (!f.tipoId || d.tipoId === f.tipoId) &&
      (!f.bairroId || d.bairroId === f.bairroId) &&
      (!f.vereadorId || d.vereadorId === f.vereadorId) &&
      (!texto || simplificar(`${d.protocolo ?? ''} ${d.descricao} ${d.autorNome}`).includes(texto)),
  );
}

/** Abertas: as mais antigas na etapa primeiro. Encerradas: as mais recentes primeiro. */
export function ordenar(demandas: Demanda[]): Demanda[] {
  return [...demandas].sort((a, b) => {
    const diferenca = inicioDaEtapa(a).toMillis() - inicioDaEtapa(b).toMillis();
    return ['entregue', 'arquivada', 'cancelada'].includes(a.status) ? -diferenca : diferenca;
  });
}

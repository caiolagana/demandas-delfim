/**
 * O que mudou em uma demanda, para o histórico. Recebe os dados antes e depois da gravação.
 * Rascunhos não têm histórico: ele começa no registro.
 */
export function eventosDe(antes, depois) {
  if (!antes || !depois || depois.status === 'rascunho') return [];
  const eventos = [];
  if (antes.status !== depois.status) {
    const motivo =
      depois.status === 'arquivada'
        ? depois.motivoArquivamento
        : depois.status === 'cancelada'
          ? depois.motivoCancelamento
          : undefined;
    eventos.push({
      acao: 'status',
      de: antes.status,
      para: depois.status,
      ...(motivo && { motivo }),
    });
  }
  // O que muda junto com o registro é preenchimento do rascunho, não alteração.
  if (antes.status === 'rascunho') return eventos;

  if (antes.vereadorId !== depois.vereadorId) {
    eventos.push({ acao: 'vereador', de: antes.vereadorNome, para: depois.vereadorNome });
  }
  if (antes.tipoId !== depois.tipoId) {
    eventos.push({ acao: 'tipo', de: antes.tipoId, para: depois.tipoId });
  }
  const mudou = (campo) => JSON.stringify(antes[campo]) !== JSON.stringify(depois[campo]);
  const campos = ['descricao', 'bairroId', 'localizacao', 'fotos'].filter(mudou);
  if (campos.length) eventos.push({ acao: 'edicao', campos });
  return eventos;
}

/** Ano do protocolo no horário de Brasília: o servidor roda em UTC. */
export function anoDe(data) {
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    timeZone: 'America/Sao_Paulo',
  }).format(data);
}

export const formatarProtocolo = (ano, numero) => `${ano}-${String(numero).padStart(4, '0')}`;

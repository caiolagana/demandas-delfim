/** Títulos por status. O executivo tem texto próprio: para ele, a demanda está chegando. */
const TITULOS = {
  preparacao: 'Nova demanda para você analisar',
  enviada: 'Demanda enviada à prefeitura',
  recebida: 'Demanda recebida pela prefeitura',
  execucao: 'Demanda em execução',
  entregue: 'Demanda entregue',
  arquivada: 'Demanda arquivada',
  cancelada: 'Demanda cancelada',
};

/**
 * Quem avisar de uma mudança. `executivos: true` vale para todos os executivos.
 * Quem fez a mudança nunca é avisado dela.
 */
export function avisosDe(antes, depois) {
  if (!antes || !depois || depois.status === 'rascunho') return [];
  const mudouStatus = antes.status !== depois.status;
  const trocouVereador = antes.vereadorId !== depois.vereadorId;
  if (!mudouStatus && !trocouVereador) return [];

  const corpo = [depois.protocolo, resumir(depois.descricao)].filter(Boolean).join(' · ');
  const motivo =
    depois.status === 'arquivada'
      ? depois.motivoArquivamento
      : depois.status === 'cancelada'
        ? depois.motivoCancelamento
        : '';
  const aviso = {
    titulo: TITULOS[depois.status],
    corpo: motivo ? `${corpo}\nMotivo: ${resumir(motivo)}` : corpo,
  };

  // Em preparação, a novidade é só para o vereador: o autor acabou de registrar.
  const uids =
    depois.status === 'preparacao' ? [depois.vereadorId] : [depois.autorId, depois.vereadorId];
  const avisos = [
    { ...aviso, uids: [...new Set(uids)].filter((u) => u && u !== depois.atualizadoPor) },
  ];
  if (mudouStatus && depois.status === 'enviada') {
    avisos.push({ titulo: 'Nova demanda para a prefeitura', corpo, executivos: true });
  }
  return avisos.filter((a) => a.executivos || a.uids.length);
}

const resumir = (texto = '', max = 120) =>
  texto.length > max ? `${texto.slice(0, max - 1).trimEnd()}…` : texto;

/** Formato lido pelo service worker do Angular, que mostra o aviso e abre a demanda ao toque. */
export function mensagem(aviso, demandaId, tag) {
  return {
    webpush: {
      headers: { Urgency: 'normal', TTL: String(3 * 24 * 3600) },
      notification: {
        title: aviso.titulo,
        body: aviso.corpo,
        icon: '/icons/icone-192.png',
        lang: 'pt-BR',
        // Se a entrega se repetir, substitui em vez de duplicar.
        tag,
        data: {
          onActionClick: {
            default: { operation: 'navigateLastFocusedOrOpen', url: `/demandas/${demandaId}` },
          },
        },
      },
    },
  };
}

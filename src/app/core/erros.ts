/** Erro previsto pelo app, com mensagem em MENSAGENS. */
export class ErroApp extends Error {
  constructor(readonly code: `app/${string}`) {
    super(code);
  }
}

const MENSAGENS: Record<string, string> = {
  'auth/invalid-credential': 'E-mail ou senha incorretos.',
  'auth/wrong-password': 'E-mail ou senha incorretos.',
  'auth/user-not-found': 'E-mail ou senha incorretos.',
  'auth/invalid-email': 'E-mail inválido.',
  'auth/email-already-in-use': 'Já existe uma conta com este e-mail. Tente entrar.',
  'auth/weak-password': 'Senha fraca. Use ao menos 8 caracteres.',
  'auth/too-many-requests': 'Muitas tentativas. Aguarde alguns minutos.',
  'auth/network-request-failed': 'Sem conexão. Verifique a internet e tente de novo.',
  'auth/popup-blocked': 'O navegador bloqueou a janela do Google. Libere pop-ups e tente de novo.',
  'auth/user-disabled': 'Esta conta foi desativada.',
  'permission-denied': 'Você não tem permissão para fazer isto.',
  'storage/unauthorized': 'Você não tem permissão para fazer isto.',
  'storage/retry-limit-exceeded': 'Sem conexão. Verifique a internet e tente de novo.',
  'app/sem-conexao': 'É preciso conexão para isto. Tente de novo quando houver sinal.',
  'app/fotos-sem-conexao':
    'As fotos só podem ser enviadas com conexão. Remova-as para salvar agora, ou tente quando houver sinal.',
  'app/email-nao-verificado':
    'Confirme seu e-mail antes de registrar. O link foi enviado no cadastro; você pode reenviá-lo no Perfil.',
  'app/foto-invalida': 'Não foi possível ler esta imagem. Tente outra, em JPG ou PNG.',
  'functions/unauthenticated': 'Por segurança, saia, entre de novo e repita a operação.',
  'functions/failed-precondition':
    'Você é o único admin ativo. Torne outra pessoa admin antes de excluir a sua conta.',
  'auth/user-mismatch': 'Escolha a mesma conta do Google com que você entrou.',
  unavailable: 'Sem conexão. Verifique a internet e tente de novo.',
};

/** Texto para o usuário, ou null quando ele mesmo cancelou a ação. */
export function mensagemDeErro(erro: unknown): string | null {
  const codigo = (erro as { code?: string } | null)?.code ?? '';
  if (codigo === 'auth/popup-closed-by-user' || codigo === 'auth/cancelled-popup-request')
    return null;
  if (!MENSAGENS[codigo]) console.error(erro);
  return MENSAGENS[codigo] ?? 'Algo deu errado. Tente novamente.';
}

import { ErroApp } from './erros';

const LADO_MAXIMO = 1600;
/** O Storage recusa a partir de 2 MB. */
const TAMANHO_MAXIMO = 2 * 1024 * 1024 - 1;

export function caberEm(largura: number, altura: number, lado: number) {
  const escala = Math.min(1, lado / Math.max(largura, altura));
  return { largura: Math.round(largura * escala), altura: Math.round(altura * escala) };
}

/** Reduz a foto e a regrava como JPEG. Redesenhar também descarta os metadados, inclusive o GPS. */
export async function comprimir(arquivo: Blob) {
  const original = await createImageBitmap(arquivo).catch(() => {
    throw new ErroApp('app/foto-invalida');
  });
  const { largura, altura } = caberEm(original.width, original.height, LADO_MAXIMO);
  const tela = document.createElement('canvas');
  tela.width = largura;
  tela.height = altura;
  const contexto = tela.getContext('2d')!;
  // JPEG não tem transparência: sem isto, um PNG transparente ficaria preto.
  contexto.fillStyle = '#fff';
  contexto.fillRect(0, 0, largura, altura);
  contexto.drawImage(original, 0, 0, largura, altura);
  original.close();
  for (const qualidade of [0.8, 0.6, 0.4]) {
    const blob = await new Promise<Blob | null>((r) => tela.toBlob(r, 'image/jpeg', qualidade));
    if (blob && blob.size <= TAMANHO_MAXIMO) return { blob, largura, altura };
  }
  throw new ErroApp('app/foto-invalida');
}

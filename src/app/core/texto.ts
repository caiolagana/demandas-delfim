/** Sem acentos, maiúsculas nem espaços sobrando, para "agua" encontrar "Água". */
export const simplificar = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

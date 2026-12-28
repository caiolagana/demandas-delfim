import { separarNomes } from './lista';

it('separarNomes ignora vazios e detecta repetidos sem diferenciar acentos', () => {
  expect(separarNomes('Água  Limpa\n\n barra \nCENTRO\nBarra', ['Centro'])).toEqual({
    novos: ['Água Limpa', 'barra'],
    repetidos: ['CENTRO', 'Barra'],
  });
});

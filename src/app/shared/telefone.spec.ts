import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MascaraTelefone, formatarTelefone } from './telefone';

@Component({
  imports: [ReactiveFormsModule, MascaraTelefone],
  template: `<input type="tel" appTelefone [formControl]="controle" />`,
})
class Tela {
  controle = new FormControl('');
}

describe('telefone', () => {
  it.each([
    ['', ''],
    ['3', '(3'],
    ['35', '(35'],
    ['359', '(35)9'],
    ['3533334444', '(35)3333-4444'],
    ['35999990000', '(35)99999-0000'],
    ['359999900001', '(35)99999-0000'],
    ['+55 35 99999-0000', '(35)99999-0000'],
    ['5535999990000', '(35)99999-0000'],
    ['035999990000', '(35)99999-0000'],
    ['559999900001', '(55)99999-0000'],
    ['abc', ''],
  ])('formata "%s" como "%s"', (entrada, saida) => expect(formatarTelefone(entrada)).toBe(saida));

  function campo() {
    const tela = TestBed.createComponent(Tela);
    tela.detectChanges();
    const el: HTMLInputElement = tela.nativeElement.querySelector('input');
    const digitar = (valor: string, cursor = valor.length) => {
      el.value = valor;
      el.setSelectionRange(cursor, cursor);
      el.dispatchEvent(new Event('input'));
    };
    return { el, digitar, controle: tela.componentInstance.controle };
  }

  it('mascara a cada dígito e deixa apagar tudo', () => {
    const { el, digitar, controle } = campo();
    for (const n of '35999990000') digitar(el.value + n);
    expect(el.value).toBe('(35)99999-0000');
    expect(controle.value).toBe('(35)99999-0000');
    for (let i = 0; i < 11; i++) digitar(el.value.slice(0, -1));
    expect(el.value).toBe('');
  });

  it('mantém o cursor ao corrigir um dígito no meio', () => {
    const { el, digitar } = campo();
    digitar('(35)9999-0000', 6);
    expect(el.selectionStart).toBe(6);
  });
});

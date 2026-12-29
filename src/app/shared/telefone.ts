import { Directive, ElementRef, inject } from '@angular/core';
import { NgControl } from '@angular/forms';

/** (35)99999-0000, ou (35)3333-4444 para fixo. Aceita número incompleto, colado ou com +55. */
export function formatarTelefone(texto: string): string {
  let d = texto.replace(/\D/g, '');
  // Sem o "+", só 13 dígitos provam que 55 é o país: também existe o DDD 55.
  if (texto.trim().startsWith('+55') || (d.length === 13 && d.startsWith('55'))) d = d.slice(2);
  d = d.replace(/^0+/, '').slice(0, 11);
  if (!d) return '';
  if (d.length < 3) return `(${d}`;
  const corte = d.length === 11 ? 7 : 6;
  const fim = d.slice(corte);
  return `(${d.slice(0, 2)})${d.slice(2, corte)}${fim && '-' + fim}`;
}

/** Aplica a máscara enquanto a pessoa digita, sem tirar o cursor do lugar. */
@Directive({ selector: 'input[appTelefone]', host: { '(input)': 'mascarar()' } })
export class MascaraTelefone {
  private readonly campo = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  private readonly controle = inject(NgControl, { self: true });

  protected mascarar(): void {
    const { value, selectionStart } = this.campo;
    const novo = formatarTelefone(value);
    let cursor = novo.length;
    if (selectionStart !== null && selectionStart < value.length) {
      let digitos = value.slice(0, selectionStart).replace(/\D/g, '').length;
      cursor = 0;
      while (digitos > 0 && cursor < novo.length) if (/\d/.test(novo[cursor++])) digitos--;
    }
    this.controle.control?.setValue(novo);
    this.campo.setSelectionRange(cursor, cursor);
  }
}

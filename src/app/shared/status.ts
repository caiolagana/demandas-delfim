import { Component, computed, input } from '@angular/core';
import { ROTULO_STATUS, Status } from '../core/demanda';

@Component({
  selector: 'app-status',
  template: `{{ rotulo() }}`,
  host: { '[style.--cor]': 'cor()' },
  styles: `
    :host {
      display: inline-block;
      padding: 0 8px;
      border: 1px solid var(--cor);
      border-radius: 12px;
      background: var(--cor-superficie);
      color: var(--cor);
      font-size: 0.8125rem;
      font-weight: 600;
      line-height: 22px;
      white-space: nowrap;
    }
  `,
})
export class ChipStatus {
  readonly status = input.required<Status>();
  protected readonly rotulo = computed(() => ROTULO_STATUS[this.status()]);
  protected readonly cor = computed(() => `var(--cor-status-${this.status()})`);
}

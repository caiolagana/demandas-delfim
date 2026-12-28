import { DOCUMENT, Injectable, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { SwUpdate, VersionReadyEvent } from '@angular/service-worker';
import { filter, map } from 'rxjs';

/** Informa quando o service worker baixou uma nova versão do app. */
@Injectable({ providedIn: 'root' })
export class Atualizacao {
  private readonly swUpdate = inject(SwUpdate);
  private readonly document = inject(DOCUMENT);

  readonly disponivel = toSignal(
    this.swUpdate.versionUpdates.pipe(
      filter((e): e is VersionReadyEvent => e.type === 'VERSION_READY'),
      map(() => true),
    ),
    { initialValue: false },
  );

  async aplicar(): Promise<void> {
    await this.swUpdate.activateUpdate();
    this.document.location.reload();
  }
}

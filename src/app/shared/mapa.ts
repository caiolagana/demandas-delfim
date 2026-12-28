import {
  Component,
  DestroyRef,
  ElementRef,
  ViewEncapsulation,
  afterNextRender,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type * as Leaflet from 'leaflet';

export interface Ponto {
  latitude: number;
  longitude: number;
}

/** Centro de Delfim Moreira, onde o mapa abre quando ainda não há ponto. */
export const CENTRO: Ponto = { latitude: -22.5086, longitude: -45.2803 };
const RAIO_MUNICIPIO_KM = 25;

export function distanciaKm(a: Ponto, b: Ponto): number {
  const rad = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * rad;
  const dLon = (b.longitude - a.longitude) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

export const longeDoMunicipio = (p: Ponto) => distanciaKm(p, CENTRO) > RAIO_MUNICIPIO_KM;

/** Mapa com um pino. Se `editavel`, clicar no mapa ou arrastar o pino muda o ponto. */
@Component({
  selector: 'app-mapa',
  template: `<div #alvo class="mapa"></div>`,
  styleUrl: './mapa.scss',
  // O Leaflet cria os próprios elementos, fora do template.
  encapsulation: ViewEncapsulation.None,
})
export class Mapa {
  readonly ponto = input<Ponto | null>(null);
  readonly editavel = input(false);
  readonly pontoMudou = output<Ponto>();

  private readonly alvo = viewChild.required<ElementRef<HTMLElement>>('alvo');
  private readonly mapa = signal<Leaflet.Map | null>(null);
  private L!: typeof Leaflet;
  private pino: Leaflet.Marker | null = null;

  constructor() {
    let destruido = false;
    afterNextRender(async () => {
      const modulo = await import('leaflet');
      if (destruido) return;
      this.L = (modulo as unknown as { default?: typeof Leaflet }).default ?? modulo;
      const p = this.ponto() ?? CENTRO;
      const mapa = this.L.map(this.alvo().nativeElement).setView(
        [p.latitude, p.longitude],
        this.ponto() ? 16 : 13,
      );
      this.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(mapa);
      mapa.on('click', (e) => this.editavel() && this.emitir(e.latlng));
      this.mapa.set(mapa);
    });
    inject(DestroyRef).onDestroy(() => {
      destruido = true;
      this.mapa()?.remove();
    });

    effect(() => {
      const mapa = this.mapa();
      const p = this.ponto();
      if (!mapa) return;
      if (!p) {
        this.pino?.remove();
        this.pino = null;
        return;
      }
      const onde: Leaflet.LatLngTuple = [p.latitude, p.longitude];
      if (this.pino) {
        this.pino.setLatLng(onde);
      } else {
        this.pino = this.L.marker(onde, {
          draggable: this.editavel(),
          title: 'Local da demanda',
          icon: this.L.divIcon({
            className: 'mapa-pino',
            iconSize: [32, 40],
            iconAnchor: [16, 40],
            html: '<svg viewBox="0 0 32 40"><path d="M16 39C16 39 30 25 30 15A14 14 0 0 0 2 15C2 25 16 39 16 39Z"/><circle cx="16" cy="15" r="5"/></svg>',
          }),
        }).addTo(mapa);
        this.pino.on('dragend', () => this.emitir(this.pino!.getLatLng()));
      }
      if (!mapa.getBounds().contains(onde)) mapa.setView(onde, 16);
    });
  }

  private emitir(p: Leaflet.LatLng): void {
    // O mapa se repete na horizontal: wrap() traz a longitude de volta ao intervalo válido.
    const { lat, lng } = p.wrap();
    this.pontoMudou.emit({ latitude: lat, longitude: lng });
  }
}

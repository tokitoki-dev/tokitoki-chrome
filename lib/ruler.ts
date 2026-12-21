import type { Span } from './activity';

/**
 * Geometry of the day ruler in the popup: one local day across 288 units,
 * a tick every half hour, a taller one every three hours, the site's active
 * spans as tinted bands with a solid base, and a line at the current time.
 * Lines sit on half units so a 1px stroke lands on a whole pixel.
 */
export const RULER_WIDTH = 288;
export const RULER_HEIGHT = 24;
const MINUTES = 24 * 60;
const UNIT = RULER_WIDTH / MINUTES; // 0.2 per minute
const BASE = 3;

const x = (minute: number) => 0.5 + minute * UNIT;

export type Tick = { x: number; major: boolean };
export type Band = { x: number; width: number };

export function ticks(): Tick[] {
  return Array.from({ length: 49 }, (_, i) => ({ x: x(i * 30), major: i % 6 === 0 }));
}

/** At least one unit wide, so a single minute still shows. */
export function bands(spans: readonly Span[]): Band[] {
  return spans.map(({ start, end }) => ({ x: x(start), width: Math.max((end - start) * UNIT, 1) }));
}

export function nowX(minute: number): number {
  return x(minute);
}

const SVG = 'http://www.w3.org/2000/svg';

function el(name: string, attrs: Record<string, string | number>): SVGElement {
  const node = document.createElementNS(SVG, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

/** Fills `svg` with the ruler for these spans and the current minute. */
export function drawRuler(svg: SVGSVGElement, spans: readonly Span[], minute: number): void {
  svg.setAttribute('viewBox', `0 0 ${RULER_WIDTH + 1} ${RULER_HEIGHT}`);
  svg.replaceChildren();
  for (const b of bands(spans)) {
    svg.append(el('rect', { class: 'active-band', x: b.x, y: 0, width: b.width, height: RULER_HEIGHT }));
    svg.append(
      el('rect', { class: 'active-line', x: b.x, y: RULER_HEIGHT - BASE, width: b.width, height: BASE }),
    );
  }
  for (const t of ticks()) {
    svg.append(
      el('line', {
        class: t.major ? 'tick-major' : 'tick',
        x1: t.x,
        x2: t.x,
        y1: t.major ? 8 : 16,
        y2: RULER_HEIGHT,
      }),
    );
  }
  const n = nowX(minute);
  svg.append(el('line', { class: 'now', x1: n, x2: n, y1: 0, y2: RULER_HEIGHT }));
}

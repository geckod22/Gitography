import type { NormalizedConfig } from './config.ts';
import type { LanguageShare } from './languages.ts';
import { escapeSvg } from './render.ts';

interface LanguageWorld { svg: string; description: string }
type LanguageColor = (name: string) => string;

function label(config: NormalizedConfig, x: number, y: number, value: string, size = 12, weight = 400, anchor = 'start'): string {
  return `<text x="${x}" y="${y}" fill="#${config.colors.text}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}">${escapeSvg(value)}</text>`;
}
function legend(config: NormalizedConfig, shares: readonly LanguageShare[], color: LanguageColor, planetary: boolean): string {
  return shares.map((share, index) => {
    const x = planetary ? 286 : 24 + index % 2 * 274;
    const y = planetary ? 174 + index * 31 : 350 + Math.floor(index / 2) * 27;
    const limit = planetary ? 24 : 20;
    const name = [...share.name].length > limit ? `${[...share.name].slice(0, limit - 1).join('')}…` : share.name;
    return `<circle cx="${x + 5}" cy="${y - 4}" r="5" fill="#${color(share.name)}"/>${label(config, x + (planetary ? 20 : 19), y, name, 12, 600)}${label(config, planetary ? 548 : x + 258, y, `${share.percentage.toFixed(1)}%`, 12, 400, 'end')}`;
  }).join('');
}

function planetary(config: NormalizedConfig, shares: readonly LanguageShare[], color: LanguageColor): LanguageWorld {
  const total = shares.reduce((sum, share) => sum + share.bytes, 0);
  const animated = config.languageMotion === 'animated';
  const { accent, border, text } = config.colors;
  const nodes = [`<circle cx="150" cy="250" r="122" fill="#${accent}" opacity=".035" aria-hidden="true"/>`];
  for (let index = 0; index < 22; index++) nodes.push(`<circle cx="${35 + index * 73 % 230}" cy="${137 + index * 53 % 225}" r="${index % 3 === 0 ? 1.1 : .65}" fill="#${text}" opacity=".22" aria-hidden="true"/>`);
  const phases = [24, 145, 258, 69, 194, 317];
  // Keep the entire orbit inside x=24..276, including a single 100% planet.
  const outerOrbit = Math.min(104, 126 - 27 * Math.sqrt((shares[0]?.bytes ?? 0) / total));
  shares.forEach((_, index) => nodes.push(`<circle cx="150" cy="250" r="${outerOrbit - index * 16}" fill="none" stroke="#${border}" aria-hidden="true"/>`));
  nodes.push(`<g aria-hidden="true"><circle cx="150" cy="250" r="18" fill="#${accent}" opacity=".08"/><circle cx="150" cy="250" r="11" fill="#${accent}" opacity=".15"/><circle cx="150" cy="250" r="7" fill="#${accent}"/></g>`);
  const rules: string[] = [];
  shares.forEach((share, index) => {
    const orbit = outerOrbit - index * 16;
    const angle = (phases[index] ?? 0) * Math.PI / 180;
    const x = 150 + orbit * Math.cos(angle), y = 250 + orbit * Math.sin(angle);
    const radius = 27 * Math.sqrt(share.bytes / total);
    const name = `language-planetary-body-${index}`;
    if (animated) rules.push(`.${name}{transform-origin:150px 250px;animation:language-planetary-orbit ${38 + index * 7}s linear infinite}`);
    nodes.push(`<g class="language-planetary-body ${name}" data-planet-bytes="${share.bytes}" data-orbit-radius="${orbit}"><title>${escapeSvg(share.name)}: ${share.percentage.toFixed(1)}%</title><circle cx="${x}" cy="${y}" r="${radius}" fill="#${color(share.name)}"/><circle cx="${x - radius * .28}" cy="${y - radius * .3}" r="${radius * .43}" fill="#ffffff" opacity=".2"/><circle cx="${x}" cy="${y}" r="${radius}" fill="none" stroke="#${text}" stroke-opacity=".16" stroke-width=".7"/></g>`);
  });
  if (animated) nodes.push(`<style>@keyframes language-planetary-orbit{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}${rules.join('')}@media(prefers-reduced-motion:reduce){.language-planetary-body{animation:none;transform:none}}</style>`);
  nodes.push(legend(config, shares, color, true), label(config, 24, 390, 'Planet area = byte share · Orbits and speed are decorative', 10));
  return { svg: nodes.join(''), description: ' Planet areas represent repository byte shares. Orbit radii, speed, direction, central star and background stars are decorative. Reduced motion shows the complete static scene.' };
}

function ribbonPath(top: number, bottom: number, phase: number): string {
  const points = Array.from({ length: 9 }, (_, index) => {
    const angle = phase + index * Math.PI / 2;
    return { x: 24 + index * 66.5, y: 12 * Math.sin(angle), slope: 12 * Math.cos(angle) * 4 * Math.PI / 532 };
  });
  const n = (value: number): string => value.toFixed(3);
  let path = `M24 ${n(top + (points[0]?.y ?? 0))}`;
  for (let index = 1; index < points.length; index++) {
    const a = points[index - 1], b = points[index];
    if (!a || !b) throw new Error('Invalid ribbon geometry.');
    path += `C${n(a.x + 66.5 / 3)} ${n(top + a.y + a.slope * 66.5 / 3)} ${n(b.x - 66.5 / 3)} ${n(top + b.y - b.slope * 66.5 / 3)} ${n(b.x)} ${n(top + b.y)}`;
  }
  path += `L556 ${n(bottom + (points[8]?.y ?? 0))}`;
  for (let index = points.length - 1; index > 0; index--) {
    const a = points[index], b = points[index - 1];
    if (!a || !b) throw new Error('Invalid ribbon geometry.');
    path += `C${n(a.x - 66.5 / 3)} ${n(bottom + a.y - a.slope * 66.5 / 3)} ${n(b.x + 66.5 / 3)} ${n(bottom + b.y + b.slope * 66.5 / 3)} ${n(b.x)} ${n(bottom + b.y)}`;
  }
  return path + 'Z';
}
function ribbons(config: NormalizedConfig, shares: readonly LanguageShare[], color: LanguageColor): LanguageWorld {
  const total = shares.reduce((sum, share) => sum + share.bytes, 0);
  const animated = config.languageMotion === 'animated';
  const bands = (moving: boolean, measured: boolean): string => {
    let offset = 151;
    return shares.map((share, index) => {
      const top = offset;
      const bottom = index === shares.length - 1 ? 305 : top + 154 * share.bytes / total;
      offset = bottom;
      const path = ribbonPath(top, bottom, 0);
      const phases = moving ? [0, Math.PI / 2, Math.PI, 3 * Math.PI / 2, 2 * Math.PI].map(phase => ribbonPath(top, bottom, phase)) : [];
      const measurement = measured ? ` data-ribbon-bytes="${share.bytes}" data-ribbon-top="${top}" data-ribbon-bottom="${bottom}"` : '';
      return `<path d="${path}" fill="#${color(share.name)}"${measurement}><title>${escapeSvg(share.name)}: ${share.percentage.toFixed(1)}%</title>${moving ? `<animate attributeName="d" values="${phases.join(';')}" dur="12s" repeatCount="indefinite" calcMode="linear" keyTimes="0;.25;.5;.75;1"/>` : ''}</path>`;
    }).join('');
  };
  const chart = animated
    ? `<g class="language-ribbons-moving">${bands(true, true)}</g><g class="language-ribbons-still" display="none" aria-hidden="true">${bands(false, false)}</g><style>@media(prefers-reduced-motion:reduce){.language-ribbons-moving{display:none}.language-ribbons-still{display:inline}}</style>`
    : bands(false, true);
  return { svg: chart + legend(config, shares, color, false) + label(config, 24, 328, 'Ribbon thickness = byte share · The wave is decorative', 10), description: ' Ribbon thickness represents repository byte shares. A shared traveling wave preserves proportions; movement is decorative, not a history of language usage. Reduced motion shows the complete static scene.' };
}

// Shares are complete, nonempty and bounded to six entries by languageShares.
export function renderLanguageWorld(config: NormalizedConfig, shares: readonly LanguageShare[], color: LanguageColor): LanguageWorld {
  return config.languageLayout === 'planetary' ? planetary(config, shares, color) : ribbons(config, shares, color);
}

import type { NormalizedConfig } from './config.ts';

interface LanguageMotion {
  wrapSector: (svg: string) => string;
  wrapBar: (svg: string) => string;
  center: string;
  extra: string;
  description: string;
}

// Called only for complete, nonempty languages; metadata and legend stay outside motion.
export function languageMotion(config: NormalizedConfig): LanguageMotion {
  const text = config.colors.text;
  const heading = `<text x="142" y="223" fill="#${text}" font-size="13" text-anchor="middle">Languages</text>`;
  const number = `<text x="142" y="246" fill="#${text}" font-size="22" font-weight="600" text-anchor="middle">100%</text>`;
  const donut = config.languageLayout === 'donut';
  const result: LanguageMotion = { wrapSector: svg => svg, wrapBar: svg => svg, center: donut ? heading + number : '', extra: '', description: '' };
  if (config.languageMotion === 'static') return result;
  if (config.languageMotion === 'flow') {
    const gradientId = 'language-flow-gradient';
    const start = config.languageLayout === 'compact' ? 0 : 24;
    const stops = config.theme === 'github-light'
      ? '<stop offset="0" stop-color="#172554" stop-opacity="0"/><stop offset=".28" stop-color="#172554" stop-opacity=".32"/><stop offset=".48" stop-color="#ffffff" stop-opacity=".95"/><stop offset=".58" stop-color="#ffffff" stop-opacity=".9"/><stop offset=".8" stop-color="#172554" stop-opacity=".32"/><stop offset="1" stop-color="#172554" stop-opacity="0"/>'
      : '<stop offset="0" stop-color="#ffffff" stop-opacity="0"/><stop offset=".35" stop-color="#ffffff" stop-opacity=".12"/><stop offset=".5" stop-color="#ffffff" stop-opacity=".85"/><stop offset=".65" stop-color="#ffffff" stop-opacity=".12"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/>';
    const wrap = (svg: string): string => {
      const reflection = svg.replace(/fill="#[\da-f]+"/, `fill="url(#${gradientId})"`).replace(/<title>[\s\S]*?<\/title>/, '');
      return svg + `<g class="language-flow-light" opacity="0" aria-hidden="true" pointer-events="none">${reflection}</g>`;
    };
    result.wrapBar = wrap;
    result.wrapSector = wrap;
    result.extra = `<defs><linearGradient id="${gradientId}" gradientUnits="userSpaceOnUse" x1="${start - 110}" y1="0" x2="${start - 10}" y2="0">${stops}<animateTransform attributeName="gradientTransform" type="translate" values="0 0;0 0;680 0;680 0" keyTimes="0;.08;.7;1" dur="8s" repeatCount="indefinite"/></linearGradient></defs><style>@keyframes language-flow-visible{from,to{opacity:1}}.language-flow-light{animation:language-flow-visible 8s linear infinite}@media(prefers-reduced-motion:reduce){.language-flow-light{display:none;animation:none}}</style>`;
    result.description = ' A decorative reflection sweeps from left to right across the complete colored bars in an 8-second loop with a quiet pause. Widths and percentage labels stay fixed at actual byte shares. The light does not encode changes in usage over time. Reduced motion shows the complete static chart.';
    return result;
  }
  if (config.languageMotion === 'orbit') {
    const lightTheme = config.theme === 'github-light';
    const halo = lightTheme ? '#d97706' : '#b9e2ff';
    const outline = lightTheme ? ' stroke="#593b15" stroke-width="1.3"' : '';
    result.extra = `<style>@keyframes language-orbit-turn{from{opacity:1;transform:rotate(0deg)}to{opacity:1;transform:rotate(360deg)}}.language-orbit-runner{opacity:0;transform-origin:142px 226px;animation:language-orbit-turn 14s linear infinite}@media(prefers-reduced-motion:reduce){.language-orbit-runner{display:none;animation:none}}</style><g class="language-orbit-runner" opacity="0" aria-hidden="true" pointer-events="none"><path d="M94.392 158.011A83 83 0 0 1 142 143" fill="none" stroke="${halo}" stroke-width="5" stroke-linecap="round" opacity=".18"/><path d="M120.518 145.829A83 83 0 0 1 142 143" fill="none" stroke="#ffffff" stroke-width="1.7" stroke-linecap="round" opacity=".8"/><circle cx="142" cy="143" r="9" fill="${halo}" opacity=".11"/><circle cx="142" cy="143" r="5.8" fill="${halo}" opacity=".26"/><circle cx="142" cy="143" r="${lightTheme ? 3.5 : 3}" fill="#ffffff"${outline}/><circle cx="142" cy="142.3" r="1.2" fill="#ffffff"/></g>`;
    result.description = ' A decorative light circles the donut every 14 seconds; position and speed do not encode additional data. Reduced motion shows the complete static chart.';
    return result;
  }
  const maskId = 'language-fill-mask';
  if (config.languageLayout === 'bars' || config.languageLayout === 'compact') {
    const rules = '@keyframes language-fill-grow{0%,5%{transform:scaleX(0);opacity:1}45%,87%{transform:scaleX(1);opacity:1}98%{transform:scaleX(1);opacity:0}100%{transform:scaleX(0);opacity:0}}';
    if (config.languageLayout === 'bars') {
      result.wrapBar = svg => svg.replace('<rect ', '<rect class="language-fill-bar" ');
      result.extra = `<style>${rules}.language-fill-bar{transform-box:fill-box;transform-origin:left center;animation:language-fill-grow 12s linear infinite}@media(prefers-reduced-motion:reduce){.language-fill-bar{animation:none;transform:none;opacity:1}}</style>`;
      result.description = ' Bars grow from zero to their final widths over 4.8 seconds, then hold, fade and restart in a 12-second loop. Labels always show final byte shares, not animation progress. Reduced motion shows the complete static chart.';
    } else {
      result.wrapSector = svg => `<g class="language-fill-chart" mask="url(#${maskId})">${svg}</g>`;
      result.extra = `<defs><mask id="${maskId}" maskUnits="userSpaceOnUse" x="24" y="137" width="532" height="18"><rect class="language-fill-sweep" x="24" y="137" width="532" height="18" fill="#ffffff"/></mask></defs><style>${rules}.language-fill-sweep{transform-origin:24px 137px;animation:language-fill-grow 12s linear infinite}@media(prefers-reduced-motion:reduce){.language-fill-sweep{animation:none;transform:none;opacity:1}.language-fill-chart{mask:none}}</style>`;
      result.description = ' The segmented bar reveals from left to right over 4.8 seconds, then holds, fades and restarts in a 12-second loop. Legend percentages always show final byte shares. Reduced motion shows the complete static chart.';
    }
    return result;
  }
  const radius = donut ? 69 : 42;
  const circumference = 2 * Math.PI * radius;
  result.wrapSector = svg => `<g class="language-fill-chart" mask="url(#${maskId})">${svg}</g>`;
  const mask = `<defs><mask id="${maskId}" maskUnits="userSpaceOnUse" x="24" y="128" width="230" height="194"><circle class="language-fill-reveal" cx="142" cy="226" r="${radius}" fill="none" stroke="#ffffff" stroke-width="${donut ? 30 : 84}" stroke-dasharray="${circumference} ${circumference}" transform="rotate(-90 142 226)"/></mask></defs>`;
  const rules = [`@keyframes language-fill-reveal{0%,5%{stroke-dashoffset:${circumference};opacity:1}45%,87%{stroke-dashoffset:0;opacity:1}98%{stroke-dashoffset:0;opacity:0}100%{stroke-dashoffset:${circumference};opacity:0}}.language-fill-reveal{animation:language-fill-reveal 12s linear infinite}@keyframes language-fill-hide-static{from,to{opacity:0}}.language-fill-static-number{animation:language-fill-hide-static 12s linear infinite}`];
  if (!donut) {
    rules.push('@media(prefers-reduced-motion:reduce){.language-fill-reveal{animation:none;stroke-dashoffset:0;opacity:1}.language-fill-chart{mask:none}}');
    result.extra = mask + `<style>${rules.join('')}</style>`;
    result.description = ' The pie reveals clockwise over 4.8 seconds, then holds, fades and restarts in a 12-second loop. Legend percentages always show final byte shares, not animation progress. Reduced motion shows the complete static chart.';
    return result;
  }
  // Discrete SVG text frames need no script; both arc and counter use the same timeline.
  const numbers = Array.from({ length: 101 }, (_, value) => {
    const start = value === 0 ? 0 : 5 + value * .4;
    const end = value === 100 ? 100 : 5 + (value + 1) * .4;
    const name = `language-fill-number-${value}`;
    rules.push(`@keyframes ${name}{0%{opacity:${value === 0 ? 1 : 0}}${start ? `${start.toFixed(5)}%{opacity:1}` : ''}${end.toFixed(5)}%{opacity:0}${end < 100 ? '100%{opacity:0}' : ''}}.${name}{animation:${name} 12s step-end infinite}`);
    return `<text class="language-fill-number ${name}" x="142" y="246" fill="#${text}" font-size="22" font-weight="600" text-anchor="middle" opacity="0">${value}%</text>`;
  }).join('');
  rules.push('@media(prefers-reduced-motion:reduce){.language-fill-reveal{animation:none;stroke-dashoffset:0;opacity:1}.language-fill-chart{mask:none}.language-fill-number{display:none;animation:none}.language-fill-static-number{animation:none;opacity:1}}');
  result.center = heading + number.replace('<text ', '<text class="language-fill-static-number" ') + `<g aria-hidden="true">${numbers}</g>`;
  result.extra = mask + `<style>${rules.join('')}</style>`;
  result.description = ' The ring reveals clockwise over 4.8 seconds while the center counts from 0% to 100%, then holds the complete chart before restarting in a 12-second loop. The center shows animation progress; the legend always shows actual byte shares. Reduced motion shows the complete static chart.';
  return result;
}

// Gezeichnete Anzeigen: Ziffernanzeige und Cabinet.
const SEGMENTE = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcfgd', A: 'abcefg', B: 'cdefg', C: 'adef', D: 'bcdeg', E: 'adefg', '-': 'g' };
const LINIE = { a: 'M5 3H19', b: 'M21 5V18', c: 'M21 22V35', d: 'M5 37H19', e: 'M3 22V35', f: 'M3 5V18', g: 'M5 20H19' };
export function ziffern(text) {
  const z = [...text.padStart(3)].map((c, i) => `<g transform="translate(${4 + i * 33} 0) skewX(-6)"><path d="${Object.values(LINIE).join('')}" stroke="#360a08"/><path d="${[...(SEGMENTE[c] ?? '')].map((s) => LINIE[s]).join('')}" stroke="#ff3a2b"/></g>`);
  return `<svg viewBox="-1 -1 98 42" aria-hidden="true" fill="none" stroke-width="4.4" stroke-linecap="round">${z.join('')}</svg>`;
}
const ORTE = { 1: [[110, 110]], 2: [[60, 110], [160, 110]], 4: [[60, 60], [160, 60], [60, 160], [160, 160]] };
export function cabinet(name) {
  const m = name.match(/^(\d) x (\d+)/), orte = m ? ORTE[m[1]] : [], r = m ? { 8: 30, 10: 37, 12: 41 }[m[2]] : 0;
  const kreise = (f, dx, dy, farbe) => orte.map(([x, y]) => `<circle cx="${x + dx}" cy="${y + dy}" r="${r * f}" fill="${farbe}"/>`).join('');
  return `<svg viewBox="0 0 220 224" aria-hidden="true"><rect x="3" y="8" width="216" height="214" rx="15" fill="#02081f" fill-opacity=".55"/><rect x="2" y="2" width="216" height="214" rx="14" fill="url(#gCab)" stroke="#8d94a6" stroke-width="1.5"/><rect x="12" y="12" width="196" height="194" rx="8" fill="#16181e" stroke="#c6ccda" stroke-width="2"/>${[[1.04, 2, 4, '#050608'], [1, 0, 0, '#7a8090'], [0.9, 0, 0, '#0c0d11'], [0.78, 0, 0, '#2a2d36'], [0.64, 1, 2, '#20232a'], [0.5, 2, 3, '#16181d'], [0.3, 0, 0, '#434855'], [0.13, -r * 0.09, -r * 0.1, '#9ba2b3']].map((k) => kreise(...k)).join('')}</svg>`;
}

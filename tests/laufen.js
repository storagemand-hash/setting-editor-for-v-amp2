// Führt einen Testsatz aus und meldet Stand und Ergebnis an lauf.py.
import { Ausgelassen, hinweise } from './hilfe.js';
export async function laufen(satz, laden, basis = '') {
  const z = []; let fehler = 0; const melden = (weg, x) => fetch(basis + weg, { method: 'POST', mode: basis ? 'no-cors' : 'same-origin', body: JSON.stringify(x) });
  try {
    const liste = Object.entries((await laden()).default);
    for (const [i, [name, f]] of liste.entries()) {
      // Am echten Gerät: nach dem ersten Fehler nichts mehr verändern, nur noch aufräumen (letzter Test).
      if (['klang', 'schreiben', 'ordnen', 'einstellen', 'dateigeraet'].includes(satz) && fehler && i < liste.length - 1) { z.push(`-       ${name}: ausgelassen`); continue; }
      melden('/stand', [...z, `...     ${name}`].join('\n')).catch(() => {});   // falls der Browser hängt
      const t = performance.now();
      try { await f(); z.push(`OK      ${name} (${Math.round(performance.now() - t)} ms)`); }
      catch (e) { if (e instanceof Ausgelassen) z.push(`-       ${name}: ausgelassen, ${e.message}`); else { fehler++; z.push(`FEHLER  ${name}: ${e.message}`); } }
      hinweise.splice(0).forEach((h) => z.push(`          ${h}`));
    }
  } catch (e) { fehler++; z.push(`FEHLER  Testsatz lädt nicht: ${e.message}`); }
  await melden('/ergebnis', { fehler, text: z.join('\n') });
  return z.join('\n');
}

// Gemeinsame Hilfsfunktionen für die Automatik (Projekte und Ergänzungen).
import fs from 'node:fs';
import sharp from 'sharp';

// Abschnitte «### Überschrift» eines Issue-Formulars → Wert
export function parseIssue(body) {
  const sections = {};
  let current = null;
  for (const line of (body || '').split(/\r?\n/)) {
    const h = line.match(/^###\s+(.+?)\s*$/);
    if (h) { current = h[1]; sections[current] = []; continue; }
    if (current) sections[current].push(line);
  }
  return (label) => {
    const v = (sections[label] || []).join('\n').trim();
    return v === '_No response_' || v === 'None' ? '' : v;
  };
}

export const clip = (s, n) => (s || '').replace(/\s+\n/g, '\n').slice(0, n).trim();

export const slugify = (t) => (t || '').toLowerCase()
  .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);

// Links: pro Zeile Bezeichnung + URL
export function parseLinks(text, max = 4) {
  const links = [];
  for (const line of (text || '').split(/\r?\n/)) {
    const m = line.match(/https?:\/\/[^\s<>()"']+/i);
    if (!m) continue;
    const name = line.slice(0, m.index).replace(/[\s:|\-–*\[\]]+$/g, '').replace(/^[\s\-*]+/, '').trim();
    links.push({ name: (name || 'Link').slice(0, 40), url: m[0] });
    if (links.length >= max) break;
  }
  return links;
}

// Fotos aus dem Formular herunterladen, verkleinern, Metadaten (z. B. GPS) entfernen.
// prefix = Dateiname ohne Endung, z. B. «007-led-nachtlicht» → fotos/007-led-nachtlicht(-2).jpg
export async function saveFotos(text, prefix, token, max = 8) {
  const imgRe = /https:\/\/(?:github\.com\/user-attachments\/assets\/[\w-]+|user-images\.githubusercontent\.com\/[^\s)"']+|private-user-images\.githubusercontent\.com\/[^\s)"']+)/g;
  const urls = [...new Set((text || '').match(imgRe) || [])].slice(0, max);
  const fotos = [];
  for (const [i, url] of urls.entries()) {
    const res = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {}, redirect: 'follow' });
    if (!res.ok) { console.warn(`Foto ${i + 1} konnte nicht geladen werden (${res.status}).`); continue; }
    const buf = Buffer.from(await res.arrayBuffer());
    const name = `${prefix}${i ? '-' + (i + 1) : ''}.jpg`;
    try {
      await sharp(buf).rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 82, mozjpeg: true }).toFile(`fotos/${name}`);
      fotos.push(`fotos/${name}`);
    } catch (e) { console.warn(`Foto ${i + 1} ist kein lesbares Bild.`); }
  }
  return fotos;
}

export const readProjects = () => JSON.parse(fs.readFileSync('projects.json', 'utf8'));
export const writeProjects = (p) => fs.writeFileSync('projects.json', JSON.stringify(p, null, 2) + '\n');

export function output(values) {
  const out = process.env.GITHUB_OUTPUT;
  if (!out) return;
  fs.appendFileSync(out, Object.entries(values).map(([k, v]) => `${k}=${String(v).replace(/[\r\n]/g, ' ')}`).join('\n') + '\n');
}

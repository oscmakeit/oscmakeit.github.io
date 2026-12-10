// Liest ein eingereichtes Projekt (GitHub-Issue-Formular) und trägt es in projects.json ein.
import { parseIssue, clip, slugify, parseLinks, saveFotos, readProjects, writeProjects, output } from './common.mjs';

const get = parseIssue(process.env.ISSUE_BODY);
const issue = Number(process.env.ISSUE_NUMBER) || null;
const token = process.env.GH_TOKEN;

const titel = clip(get('Titel'), 80);
const text = clip(get('Kurzer Beschrieb'), 800);
const ERLAUBT = ['3D-Druck', 'Laser & Plotter', 'Elektronik', 'Coding & Robotik', 'Holz & Metall', 'Textil', 'Medien & Design'];
const techs = [...new Set(get('Technik').split(/\s*,\s*|\n/).map((t) => t.trim()).filter((t) => ERLAUBT.includes(t)))];
const tech = techs[0] || '';
if (!titel || !text || !tech) {
  console.error('Titel, Beschrieb oder Technik fehlt.');
  process.exit(1);
}

const projects = readProjects();
const nr = projects.reduce((m, p) => Math.max(m, Number(p.nr) || 0), 0) + 1;
const nr3 = String(nr).padStart(3, '0');
const fotos = await saveFotos(get('Fotos') || get('Foto'), `${nr3}-${slugify(titel) || 'projekt'}`, token, 8);

projects.push({
  nr, titel, text, tech, techs,
  niveau: clip(get('Niveau'), 30),
  klasse: clip(get('Klasse'), 30),
  jahr: clip(get('Jahr'), 9),
  material: clip(get('Material'), 120),
  zeit: clip(get('Zeitaufwand'), 60),
  vorgehen: clip(get('Vorgehen'), 5000),
  foto: fotos[0] || null, fotos,
  links: parseLinks(get('Links'), 4),
  issue,
  datum: new Date().toISOString().slice(0, 10),
});
writeProjects(projects);
output({ nr: nr3, titel });
console.log(`Projekt Nr. ${nr} «${titel}» eingetragen.`);

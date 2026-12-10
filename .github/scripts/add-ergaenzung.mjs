// Liest eine eingereichte Ergänzung (GitHub-Issue-Formular) und hängt sie an das passende Projekt in projects.json an.
import { parseIssue, clip, parseLinks, saveFotos, readProjects, writeProjects, output } from './common.mjs';

const get = parseIssue(process.env.ISSUE_BODY);
// Bei Vorschlägen aus dem privaten Repository «einreichungen» z. B. «einreichungen#12», sonst die Issue-Nummer.
const issue = process.env.ISSUE_REF || Number(process.env.ISSUE_NUMBER) || null;
const token = process.env.GH_TOKEN;

const nr = Number((get('Projektnummer').match(/\d{1,4}/) || [])[0]);
const ARTEN = ['Variante oder Weiterentwicklung', 'Weitere Fotos', 'Zusätzlicher Link', 'Tipp oder Hinweis'];
const art = ARTEN.includes(get('Art der Ergänzung')) ? get('Art der Ergänzung') : 'Ergänzung';
const titel = clip(get('Titel der Ergänzung'), 80);
const text = clip(get('Beschrieb'), 1500);
const links = parseLinks(get('Links'), 4);

const projects = readProjects();
const p = projects.find((x) => Number(x.nr) === nr);
if (!p) { console.error(`Kein Projekt mit der Nummer ${get('Projektnummer') || '(leer)'} gefunden.`); process.exit(1); }
if (!text && !links.length && !get('Fotos')) { console.error('Die Ergänzung ist leer.'); process.exit(1); }

const liste = Array.isArray(p.ergaenzungen) ? p.ergaenzungen : [];
if (issue && liste.some((e) => e.issue === issue)) { console.error(`Ergänzung aus #${issue} ist schon eingetragen.`); process.exit(1); }
const k = liste.length + 1;
const nr3 = String(nr).padStart(3, '0');
const fotos = await saveFotos(get('Fotos'), `${nr3}-erg${k}`, token, 4);

liste.push({ art, titel, text, fotos, links, issue, ...(process.env.ISSUE_REF ? { extern: true } : {}), datum: new Date().toISOString().slice(0, 10) });
p.ergaenzungen = liste;
writeProjects(projects);
output({ nr: nr3, titel: p.titel, k });
console.log(`Ergänzung ${k} zu Projekt Nr. ${nr3} «${p.titel}» eingetragen.`);

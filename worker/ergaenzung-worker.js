// Cloudflare Worker: nimmt Ergänzungen vom Formular auf oscmakeit.github.io entgegen
// und legt sie als Issue im PRIVATEN Repository oscmakeit/einreichungen ab.
// Dort prüft das Team die Einreichung und gibt sie mit dem Label «freigegeben» frei.
//
// Geheimnisse (in Cloudflare unter Settings → Variables and Secrets, Typ «Secret»):
//   GITHUB_TOKEN      Fine-grained Token, nur Repository «einreichungen», Berechtigung Issues: Read and write
//   TURNSTILE_SECRET  Secret Key des Turnstile-Widgets
// Dieser Code enthält keine Geheimnisse und darf öffentlich sein.

const ORIGIN = 'https://oscmakeit.github.io';
const REPO = 'oscmakeit/einreichungen';
const ARTEN = ['Variante oder Weiterentwicklung', 'Zusätzlicher Link', 'Tipp oder Hinweis'];

const cors = {
  'Access-Control-Allow-Origin': ORIGIN,
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
  'Vary': 'Origin',
};

const answer = (status, data) =>
  new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' } });

const clean = (v, max) =>
  typeof v === 'string' ? v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max) : '';

// Markdown-Zeichen entschärfen, damit niemand Überschriften («###») oder Erwähnungen («@») ins Issue schmuggelt.
const safe = (s) => s.replace(/^#+/gm, '').replace(/@/g, '@​').replace(/[<>]/g, '');

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (request.method !== 'POST') return answer(405, { ok: false, error: 'Nur POST erlaubt.' });
    if (request.headers.get('Origin') !== ORIGIN) return answer(403, { ok: false, error: 'Nicht erlaubt.' });

    let d;
    try { d = await request.json(); } catch { return answer(400, { ok: false, error: 'Ungültige Daten.' }); }

    // 1. Spamschutz prüfen
    const ip = request.headers.get('CF-Connecting-IP') || '';
    const form = new FormData();
    form.append('secret', env.TURNSTILE_SECRET);
    form.append('response', clean(d.token, 4096));
    if (ip) form.append('remoteip', ip);
    const ts = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', { method: 'POST', body: form }).then((r) => r.json()).catch(() => ({}));
    if (!ts.success) return answer(400, { ok: false, error: 'Der Spamschutz hat nicht geklappt. Bitte nochmals versuchen.' });

    // 2. Eingaben prüfen
    const nr = Number(String(d.nr || '').match(/^\d{1,4}$/)?.[0]);
    const art = ARTEN.includes(d.art) ? d.art : '';
    const titel = clean(d.titel, 80);
    const text = clean(d.text, 1500);
    const links = clean(d.links, 600).split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 3);
    if (!nr || !art || text.length < 10 || d.datenschutz !== true) return answer(400, { ok: false, error: 'Bitte Beschrieb ausfüllen und das Datenschutz-Häkchen setzen.' });
    if (links.some((l) => !/https:\/\/[^\s<>"']+/i.test(l))) return answer(400, { ok: false, error: 'Links müssen mit https:// beginnen.' });

    const nr3 = String(nr).padStart(3, '0');
    // Gleicher Aufbau wie das GitHub-Formular, damit die Automatik ihn lesen kann.
    const body = [
      '### Projektnummer', '', nr3, '',
      '### Art der Ergänzung', '', art, '',
      '### Titel der Ergänzung', '', safe(titel) || '_No response_', '',
      '### Beschrieb', '', safe(text), '',
      '### Links', '', links.length ? links.map(safe).join('\n') : '_No response_', '',
      '### Datenschutz', '', '- [X] Der Text enthält keine Namen von Schülerinnen und Schülern.', '',
      '---', 'Eingereicht über das Formular auf oscmakeit.github.io (ohne Anmeldung).',
    ].join('\n');

    // 3. Issue im privaten Repository anlegen
    const gh = await fetch(`https://api.github.com/repos/${REPO}/issues`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'oscmakeit-ergaenzung',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: `Vorschlag zu Nr. ${nr3}${titel ? ': ' + titel.replace(/@/g, '') : ''}`, body, labels: ['ergaenzung', 'extern'] }),
    });
    if (!gh.ok) return answer(502, { ok: false, error: 'Die Einreichung konnte nicht gespeichert werden. Bitte später nochmals versuchen.' });
    return answer(200, { ok: true });
  },
};

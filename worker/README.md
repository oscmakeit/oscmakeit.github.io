# Vorschläge ohne Anmeldung

Auf jeder Projektseite gibt es das Formular «+ Ergänzung vorschlagen». Wer es ausfüllt, braucht kein Konto.

## Ablauf

1. Das Formular schickt den Vorschlag an einen kleinen Dienst bei **Cloudflare Workers** (`ergaenzung-worker.js`).
2. Der Dienst prüft den Spamschutz (**Cloudflare Turnstile**) und die Eingaben.
3. Er legt den Vorschlag als Issue im **privaten** Repository `oscmakeit/einreichungen` ab. Nur das Team sieht ihn.
4. Das Team prüft ihn und setzt das Label **`freigegeben`**.
5. Die Automatik im Repository `einreichungen` trägt die Ergänzung auf der Seite ein und schliesst das Issue.

Fotos werden über dieses Formular bewusst nicht angenommen.

## Einrichtung

### 1. Privates Repository

- In der Organisation `oscmakeit` ein **privates** Repository `einreichungen` anlegen.
- Labels anlegen: `ergaenzung`, `extern`, `freigegeben`.
- Workflow `.github/workflows/vorschlag-uebernehmen.yml` hineinlegen.

### 2. Zwei Schlüssel (Fine-grained Tokens)

GitHub → Settings → Developer settings → Fine-grained tokens → Generate new token, Resource owner **oscmakeit**:

| Name | Repository | Berechtigung | Wohin |
|---|---|---|---|
| `worker-einreichungen` | nur `einreichungen` | Issues: Read and write | Cloudflare, Secret `GITHUB_TOKEN` |
| `site-schreiben` | nur `oscmakeit.github.io` | Contents: Read and write | Repository `einreichungen`, Actions-Secret `SITE_TOKEN` |

Ablaufdatum: höchstens ein Jahr. Danach neu erstellen und ersetzen.

### 3. Cloudflare

- **Turnstile:** Add widget, Hostname `oscmakeit.github.io`, Modus «Managed» oder «Invisible». Site Key und Secret Key notieren.
- **Worker:** Create → Hello World → Name `oscmakeit-ergaenzung` → Edit code → Inhalt von `ergaenzung-worker.js` einfügen → Deploy.
- Im Worker unter Settings → Variables and Secrets zwei **Secrets** anlegen: `GITHUB_TOKEN` und `TURNSTILE_SECRET`.

### 4. Seite verbinden

In `index.html` die Adresse des Workers und den Site Key eintragen:

```js
var WORKER_URL = 'https://oscmakeit-ergaenzung.<konto>.workers.dev';
var TURNSTILE_SITEKEY = '0x…';
```

Solange einer der beiden Werte leer ist, bleibt das Formular ausgeblendet.

## Datenschutz

- Der Spamschutz von Cloudflare wird erst geladen, wenn jemand das Formular öffnet.
- Gespeichert wird nur, was im Formular steht. Name, E-Mail oder IP-Adresse werden nicht abgelegt.
- Ungeprüfte Vorschläge liegen im privaten Repository und sind öffentlich nicht sichtbar.

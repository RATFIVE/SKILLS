# Skills

Eigene Skills für Claude, opencode und andere Coding-Agents.

Wann welcher Skill dran ist, in welcher Reihenfolge und mit Beispielen: [TUTORIAL.md](TUTORIAL.md).

## Installation & Updates

Ein Befehl installiert und aktualisiert *alle* Skills — die eigenen und die fremden:

```bash
./update-skills.sh
```

Die [Mods](#mods) dieses Repos kommen über ein eigenes Script, siehe dort.

Das Script synchronisiert die in ihm eingetragenen Quellen und meldet am Ende Skills,
die in keiner Quelle mehr vorkommen (z. B. weil sie upstream umbenannt wurden). Gelöscht
wird nie automatisch.

| Quelle | Was von dort kommt |
| --- | --- |
| `RATFIVE/SKILLS` | dieses Repo |
| [`mattpocock/skills`](https://github.com/mattpocock/skills) | `engineering/` + `productivity/` |
| [`Julian-Ivanov/website-bauen`](https://github.com/Julian-Ivanov/website-bauen) | `website-bauen` |
| [`Motionsites-AI/claude-skill`](https://github.com/Motionsites-AI/claude-skill) | `motionsites-web-builder` |
| [`Barty-Bart/motion-graphics`](https://github.com/Barty-Bart/motion-graphics) | `motion-broll`, `object-separation`, `explainer-default`, `explainer-engaging`, `explainer-high-energy`, `sound-effects` |
| [`cloudflare/security-audit-skill`](https://github.com/cloudflare/security-audit-skill) | `security-audit` |
| [`nateherkai/scroll-craft`](https://github.com/nateherkai/scroll-craft) | `scroll-craft` |

Eine weitere Quelle hinzufügen: eine Zeile im `SOURCES`-Array in [update-skills.sh](update-skills.sh).
Ein Eintrag darf ein ganzes Repo, ein Kategorie-Ordner oder ein einzelner Skill sein.

Nur dieses Repo installieren, ohne Script:

```bash
npx skills@latest add RATFIVE/SKILLS
```

## Skills

### Engineering

Code-zentrierte Skills für tägliche Entwicklungsarbeit.

- **[gh-ticket-batch](skills/engineering/gh-ticket-batch/SKILL.md)** — Alle offenen GitHub-Tickets in einem Rutsch implementieren: ein Subagent pro Ticket (unabhängige parallel, abhängige nacheinander), TDD, Playwright-Verifikation, Caveman-Simplification.
- **[merge-push-cleanup](skills/engineering/merge-push-cleanup/SKILL.md)** — Aktuellen Branch mit `--no-ff` in main mergen, main zu origin pushen, danach alle Worktrees löschen, deren Branch gemergt ist. Worktrees mit offenen Änderungen oder ungemergtem Branch werden nur aufgelistet.

### Design

- **[frontend-design-guide](skills/design/frontend-design-guide/SKILL.md)** — Frontend-Oberflächen mit echter gestalterischer Absicht bauen statt im generischen Web-Look.
- **[motion-video](skills/design/motion-video/SKILL.md)** — Kurze Erklärvideos, Werbespots und Teaser als MP4: JavaScript-Motion-Graphics mit freigestellten KI-Bildern (GPT Image), ElevenLabs-Sprecherstimme, Animationen per Wort-Zeitstempel auf dem gesprochenen Wort, Sounddesign auf -14 bis -16 LUFS. Rendert über Higgsfield Katana oder lokal mit HyperFrames (Bilder über kie.ai, fal.ai oder Higgsfield); der gewählte Weg wird in `praeferenzen.md` neben dem Skill gemerkt.
- **[teach-video](skills/design/teach-video/SKILL.md)** — `/teach` als Erklärvideo statt HTML-Lektion: 60–120 s, eine Kernidee am Beispiel aus der eigenen Mission, Abruffragen mit echter Denkpause, Abschlusstafel mit Primärquelle. Teilt sich Kursordner und Lernstand mit `/teach`. Stimme (ElevenLabs v4) und Musik über Higgsfield, Effekte aus `sound-effects`, Wort-Zeitstempel lokal mit faster-whisper, Motion Graphics aus Code, lokal gerendert mit Playwright und ffmpeg, gemischt auf -16 LUFS. Braucht die Skills `teach`, `motion-video` und `sound-effects`; die Werkzeuge richtet [scripts/setup.sh](skills/design/teach-video/scripts/setup.sh) in `~/.cache/teach-video` ein.
- **[scan-to-blender](skills/design/scan-to-blender/SKILL.md)** — iPhone-Raumscans aus 3D Model Anything (RoomPlan-JSON, LiDAR-Mesh, posierte Fotos) als fotorealistische, editierbare Blender-Räume nachbauen: Maße aus dem Scan, Aussehen aus den Fotos, danach Abgleich per Foto-Vergleich mit passenden Kameras. Nutzt die Mess-Skripte aus [wesbos/3d-model-anything](https://github.com/wesbos/3d-model-anything); die Blender-Skripte `room_to_blender.py` und `blender_compare.py` stehen im Anhang der SKILL.md. Braucht Blender 4.2+.

### Business

Skills für Geschäftsmodell- und Marktarbeit, nicht code-spezifisch.

- **[wettbewerbsanalyse](skills/business/wettbewerbsanalyse/SKILL.md)** — Geschäftsidee gegen den Markt prüfen und als HTML-Report ausliefern: Wettbewerber und Preise recherchieren, die sechs Canvas-Frameworks (Petal Diagram, Value Proposition, Kundenprofil, Product Market Fit, Business Model Canvas, Bullseye) füllen, harte Fragen mit Schweregrad stellen. Offene Entscheidungen gehen per `grilling` an den User. Diagramm-Geometrie in seiner [REFERENCE.md](skills/business/wettbewerbsanalyse/REFERENCE.md).

### Finanzen

- **[aktien-analyse](skills/finanzen/aktien-analyse/SKILL.md)** — Multi-Agent-Analyse für einen Aktien-Ticker: Technik-, News-, Fundamental- und Makro-Analyst, Faktencheck der Zahlen, Bull/Bear-Debatte mit Risk-Check, am Ende BUY/SELL/HOLD mit Entry, Stop und Positionsgröße. Daten per yfinance über [scripts/fetch_market_data.py](skills/finanzen/aktien-analyse/scripts/fetch_market_data.py); läuft mit Subagents (Claude Code, Code-Tab) und ohne (Chat), mit Websuche als Notlösung bei gesperrtem Netz. Rollen-Briefings in seiner [ROLLEN.md](skills/finanzen/aktien-analyse/ROLLEN.md).

> LLM-Analyse auf Basis öffentlicher Daten, keine Anlageberatung.

### Productivity

Allgemeine Workflow-Tools, nicht code-spezifisch.

- **[notes-to-tickets](skills/productivity/notes-to-tickets/SKILL.md)** — Roh-Aufgaben aus der explizit genannten `NOTES.md` oder `TODO.md` durch `/grill-with-docs` → `/to-spec` → `/to-tickets` Pipeline zu einem Spec-Issue mit Tickets verarbeiten (mit Checkpoints für Grilling, Test-Seams und Ticket-Schnitt).
- **[caveman](skills/productivity/caveman/SKILL.md)** — Ultra-komprimierter Antwortmodus: Füllwörter raus, technische Substanz bleibt. Wird von `gh-ticket-batch` zur Code-Vereinfachung aufgerufen.
- **[vermenschlichen](skills/productivity/vermenschlichen/SKILL.md)** — Schreibregeln für deutsche Texte ohne typische KI-Muster (aufgeblähte Bedeutung, Werbesprache, Floskeln, Gedankenstrich-Häufung, Überstrukturierung, erfundene Belege). Läuft nur, wenn `/vermenschlichen` wörtlich in der Nachricht steht.

### Steuer

Eine zusammenhängende Suite, die ein Steuer-Dokumentenarchiv von Null aufbaut und pflegt: Personenprofil erheben → daraus die nötigen Steuer-Anlagen ableiten → Dokumente einsortieren → Summen mit Belegverweis ziehen.

Einstiegspunkt ist **`steuer-init`**; die übrigen Skills rufen sich gegenseitig auf.

```
/steuer-init
  ├─ steuer-soul-pflegen        → SOUL.md    (wer bin ich steuerlich?)
  ├─ steuer-struktur-anlegen    → <Jahr>/NN_Anlage_*/   (welche Anlagen brauche ich?)
  └─ steuer-index-aktualisieren → INDEX.md

/steuer-dokument-einsortieren   → sortiert raw/ in die Anlagen
  ├─ steuer-uebersicht          → _UEBERSICHT.md (Summen mit Beleg)
  └─ steuer-index-aktualisieren → INDEX.md
```

- **[steuer-init](skills/steuer/steuer-init/SKILL.md)** — Einstiegspunkt für ein neues Archiv: schreibt die `CLAUDE.md` mit der Archiv-Konvention und fährt die Kette aus Profil, Struktur und Index an.
- **[steuer-soul-pflegen](skills/steuer/steuer-soul-pflegen/SKILL.md)** — `SOUL.md` mit allen für die Steuererklärung relevanten persönlichen Lebensumständen (jahresübergreifend, mit Zeiträumen) erstellen/aktualisieren; ableitbare Fakten aus dem Archiv, den Rest per `grilling` erfragen.
- **[steuer-struktur-anlegen](skills/steuer/steuer-struktur-anlegen/SKILL.md)** — Leitet aus `SOUL.md` ab, welche Anlagen (N, S, KAP, Vorsorgeaufwand, …) tatsächlich gebraucht werden, und legt die Jahres-/Anlagen-Ordner an. Das Mapping „Lebensumstand → Anlage" steht in seiner [REFERENCE.md](skills/steuer/steuer-struktur-anlegen/REFERENCE.md).
- **[steuer-dokument-einsortieren](skills/steuer/steuer-dokument-einsortieren/SKILL.md)** — Lose/generisch benannte PDFs lesen, nach `Datum_Absender_Betreff.pdf` umbenennen und in die passende Anlage des richtigen Steuerjahres einsortieren; Dokumente mit Mehrfach-Anlagenbezug nach `00_Quellen/`, ohne sie zu duplizieren.
- **[steuer-transaktionen-kategorisieren](skills/steuer/steuer-transaktionen-kategorisieren/SKILL.md)** — Transaktionsexport (PayPal, Kontoauszug, …) steuerlich kategorisieren; eindeutige Buchungen automatisch, unklare Positionen einzeln per `grilling` mit dem User klären.
- **[steuer-uebersicht](skills/steuer/steuer-uebersicht/SKILL.md)** — `_UEBERSICHT.md` pro Anlage: die Beträge aus den Belegen, jeweils mit Datei und Seite als Herkunft, plus Summen pro Kategorie. Nicht sicher Lesbares wird `OFFEN` markiert statt geraten.
- **[steuer-index-aktualisieren](skills/steuer/steuer-index-aktualisieren/SKILL.md)** — `INDEX.md`-Übersicht eines Dokumentenarchivs diff-basiert aktuell halten; wird von den anderen Steuer-Skills aufgerufen.

> Vorsortierung, keine steuerliche Beratung.

## Mods

Mods verändern Claude Code selbst (Anzeigen, Panels, Befehle) statt nur Anweisungen mitzugeben. Sie sind Claude-Code-Plugins, laufen nur dort und werden deshalb nicht von `update-skills.sh` installiert, sondern von:

```bash
./update-mods.sh
```

Das Repo ist ein Plugin-Marketplace namens `ratfive-mods` ([.claude-plugin/marketplace.json](.claude-plugin/marketplace.json)). Das Script trägt ihn beim ersten Lauf ein, installiert jeden dort gelisteten Mod und aktualisiert ihn später. Wie bei den Skills kommt der Stand von GitHub, also erst committen und pushen. Laufende Sitzungen übernehmen ein Update mit `/reload-plugins`. Installierte Mods, die nicht mehr im Marketplace stehen, meldet das Script, entfernt sie aber nicht.

Neuer Mod: Ordner `mods/<name>/` anlegen und in `marketplace.json` eintragen. Mod geändert: `version` in seiner `.claude-plugin/plugin.json` erhöhen, sonst sieht Claude Code kein Update.

Einen einzelnen Mod ohne Script installieren:

```bash
claude plugin install token-anzeige --marketplace RATFIVE/SKILLS
```

- **[token-anzeige](mods/token-anzeige/SKILL.md)** — Über dem Prompt eine Zeile mit Kontextfenster (Farbverlauf-Balken und Prozent), verbrauchten Tokens, geschätzten Kosten der Sitzung und den Nutzungslimits des Abos (aktuelles 5-Stunden-Limit und Wochenlimit); `/verbrauch` öffnet ein Panel mit Kontextverlauf, Limits samt Reset-Zeitpunkt, Tokens nach Art und Kosten des letzten Turns. `/verbrauch aus` bzw. `an` blendet die Zeile aus und ein.

## Struktur

```
update-skills.sh        # installiert/aktualisiert alle Skills aus allen Quellen
update-mods.sh          # installiert/aktualisiert die Mods dieses Repos
.claude-plugin/marketplace.json  # macht das Repo zum Marketplace für die Mods
mods/                   # Claude-Code-Mods (Plugins)
└── token-anzeige/
    ├── SKILL.md
    ├── .claude-plugin/plugin.json
    ├── hooks/register.tsx        # der Mod
    ├── types/index.d.ts          # Typen der gespeicherten Werte
    └── tests/anzeige.test.tsx
skills/
├── business/           # Geschäftsmodell & Markt
│   └── wettbewerbsanalyse/
│       ├── SKILL.md
│       └── REFERENCE.md         # Petal-Geometrie, Positionierungsmatrix
├── design/             # Gestaltung
│   ├── frontend-design-guide/
│   │   └── SKILL.md
│   └── motion-video/
│       └── SKILL.md
├── engineering/        # Code-zentrierte Skills
│   └── gh-ticket-batch/
│       └── SKILL.md
├── finanzen/           # Aktien & Märkte
│   └── aktien-analyse/
│       ├── SKILL.md
│       ├── ROLLEN.md             # Briefings der zehn Rollen
│       └── scripts/
│           └── fetch_market_data.py
├── productivity/       # Allgemeine Workflow-Tools
│   ├── notes-to-tickets/
│   │   └── SKILL.md
│   └── caveman/
│       └── SKILL.md
└── steuer/             # Steuererklärung: Archiv aufbauen, Dokumente, Summen
    ├── steuer-init/
    │   └── SKILL.md
    ├── steuer-soul-pflegen/
    │   └── SKILL.md
    ├── steuer-struktur-anlegen/
    │   ├── SKILL.md
    │   └── REFERENCE.md          # Lebensumstand → Anlage → Ordner
    ├── steuer-dokument-einsortieren/
    │   └── SKILL.md
    ├── steuer-transaktionen-kategorisieren/
    │   └── SKILL.md
    ├── steuer-uebersicht/
    │   └── SKILL.md
    └── steuer-index-aktualisieren/
        └── SKILL.md
```

Jeder Skill besteht aus einem Ordner mit `SKILL.md` (erforderlich) und optionalen `REFERENCE.md`, `EXAMPLES.md` oder `scripts/`.

## Herkunft

`skills/productivity/caveman` stammt ursprünglich aus [mattpocock/skills](https://github.com/mattpocock/skills)
(MIT, Copyright © Matt Pocock) und wurde hier übernommen, nachdem er dort entfernt wurde —
`gh-ticket-batch` ruft ihn produktiv auf.

`skills/finanzen/aktien-analyse` adaptiert Pipeline und Datenskript aus
[lucemia/trading-agents-plugin](https://github.com/lucemia/trading-agents-plugin)
(MIT, Copyright © 2026 David Chen).

Alle übrigen fremden Skills werden **nicht** kopiert, sondern von `update-skills.sh` direkt
aus ihrer Originalquelle installiert.

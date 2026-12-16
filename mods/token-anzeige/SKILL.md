---
name: token-anzeige
description: Mod für Claude Code, der den aktuellen Git-Branch, das aktuelle Modell, Effort-Stufe, Kontextfenster, Tokenverbrauch, geschätzte Kosten und die Nutzungslimits des Abos (5-Stunden-Fenster und Wochenlimit) über dem Prompt anzeigt und mit /verbrauch ein Panel mit Aufschlüsselung öffnet. Nutze diesen Skill, wenn der User wissen will, wie voll das Kontextfenster ist, wie viele Tokens verbraucht wurden, was die Sitzung kostet oder wie weit das Nutzungs- oder Wochenlimit ausgeschöpft ist, oder wenn die Verbrauchsanzeige ein- oder ausgeblendet werden soll.
---

# Token-Anzeige

Dieser Ordner ist ein Claude-Code-Mod (`.claude-plugin/plugin.json`, `hooks/register.tsx`). Installiert wird er mit `./update-mods.sh` im Repo-Root, über den Marketplace `ratfive-mods`; danach lädt Claude Code ihn in jeder Sitzung.

## Was der Mod zeigt

Über dem Prompt steht eine Zeile, die sich nach jeder Modellanfrage aktualisiert:

```
◆ ⎇ main │ Opus 5.5 (1M) · xhigh │ Kontext ━━━━━━━━──────  62 %  124k/200k │ ⇡ 1,2 Mio. ⇣ 18k │ ≈ $1,84 +$0,12 │ 5 Std. 23 % · Woche 41,5 %
```

- Branch: der Git-Branch des Arbeitsverzeichnisses, ganz links. Ohne Branch (detached HEAD) steht dort die kurze Revision, außerhalb eines Repos fehlt der Teil. Aktualisiert beim Start, beim Abschicken eines Prompts und am Ende jedes Turns; lange Namen werden gekürzt, unter 44 Spalten fällt der Teil weg
- Modell und Effort: das Modell des Hauptloops (wie `/model` es meldet) und die Stufe, mit der die letzte Anfrage gedacht hat (`low`, `medium`, `high`, `xhigh`, `max`). Vor der ersten Anfrage steht dort die Stufe aus den Settings (`effortLevel`); Modelle ohne Effort zeigen keine Stufe. Unter 60 Spalten Breite fällt der Teil weg
- Balken und Prozent: belegter Anteil des Kontextfensters, Farbverlauf grün → gelb → rot
- `⇡` / `⇣`: Eingabe-Tokens (ungecacht, Cache gelesen, Cache geschrieben) und Ausgabe-Tokens seit dem Laden des Mods, Subagenten eingeschlossen
- `≈ $…`: geschätzte Kosten der Sitzung wie bei `/cost`, dahinter die Kosten des laufenden Turns
- `5 Std.` / `Woche`: ausgeschöpfter Anteil des aktuellen Limits (5-Stunden-Fenster) und des Wochenlimits, wie die letzte API-Antwort sie meldet. Nur mit Abo; ohne Abo oder vor der ersten Antwort fehlt der Teil. Im Panel stehen beide mit Balken und Zeitpunkt des Resets

## Befehle

| Befehl | Wirkung |
| --- | --- |
| `/verbrauch` | Panel mit Modell und Effort-Skala, Kontextverlauf, Nutzungslimits, Tokens nach Art und Kosten öffnen |
| `/verbrauch aus` | Zeile über dem Prompt ausblenden |
| `/verbrauch an` | Zeile wieder einblenden |

## Wenn der User fragt

Fragt der User nach Kontext, Tokens, Kosten oder Limits, verweise auf die Zeile über dem Prompt und auf `/verbrauch`. Die Kosten sind eine Schätzung zu Listenpreisen, keine Rechnung; mit einem Abo fällt innerhalb des Plans nichts zusätzlich an.

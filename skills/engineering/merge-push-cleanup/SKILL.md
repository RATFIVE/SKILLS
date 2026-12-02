---
name: "merge-push-cleanup"
description: "Merge den aktuellen Branch in einen vom User genannten Ziel-Branch (z. B. `merge-push-cleanup dev`), pushe den Ziel-Branch zu origin und lösche alle abgeschlossenen Worktrees."
argument-hint: "<ziel-branch>"
---

# Merge, Push, Cleanup

Aufruf: `merge-push-cleanup <ziel-branch>`, z. B. `merge-push-cleanup dev`.

0. **Ziel-Branch bestimmen:** Der Ziel-Branch (`TARGET`) kommt aus dem Argument des Users.
   - Fehlt das Argument, nicht raten und nicht auf `main` zurückfallen. Stattdessen den User fragen, in welchen Branch gemergt werden soll: vorhandene Branches mit `git branch -a` ermitteln und als Auswahl anbieten (AskUserQuestion, falls verfügbar). Mit der Antwort als `TARGET` normal weitermachen.
   - Existiert der Branch weder lokal noch auf origin (`git rev-parse --verify "$TARGET"` bzw. `git ls-remote --heads origin "$TARGET"`), abbrechen und melden.
   - Ist der aktuelle Branch selbst der Ziel-Branch, abbrechen und melden.
1. **Prüfen:** `git status` – bei uncommitteten Änderungen abbrechen und nachfragen.
2. **Merge in den Ziel-Branch:**
   ```bash
   BRANCH=$(git branch --show-current)
   git checkout "$TARGET" && git pull origin "$TARGET"
   git merge --no-ff "$BRANCH"
   ```
   Bei Konflikten stoppen und dem User melden.
3. **Push:** `git push origin "$TARGET"`
4. **Worktrees aufräumen:**
   - `git worktree list` anzeigen.
   - Für jeden Worktree (außer dem Haupt-Worktree und dem Ziel-Branch), dessen Branch in den Ziel-Branch gemergt ist (`git branch --merged "$TARGET"`):
     ```bash
     git worktree remove <pfad>
     git branch -d <branch>
     ```
   - Branches `main`, `master` und `$TARGET` nie löschen.
   - Worktrees mit uncommitteten Änderungen oder ungemergten Branches nicht anfassen, nur auflisten.
   - Zum Schluss `git worktree prune`.
5. **Kurz berichten:** gemergter Branch, Ziel-Branch, Push-Status, gelöschte und übersprungene Worktrees.

---
name: "merge-push-cleanup"
description: "Merge den aktuellen Branch in main, pushe main zu origin und lösche alle abgeschlossenen Worktrees."
---

# Merge, Push, Cleanup

1. **Prüfen:** `git status` – bei uncommitteten Änderungen abbrechen und nachfragen.
2. **Merge zu main:**
   ```bash
   BRANCH=$(git branch --show-current)
   git checkout main && git pull origin main
   git merge --no-ff "$BRANCH"
   ```
   Bei Konflikten stoppen und dem User melden.
3. **Push:** `git push origin main`
4. **Worktrees aufräumen:**
   - `git worktree list` anzeigen.
   - Für jeden Worktree (außer main), dessen Branch in main gemergt ist (`git branch --merged main`):
     ```bash
     git worktree remove <pfad>
     git branch -d <branch>
     ```
   - Worktrees mit uncommitteten Änderungen oder ungemergten Branches nicht anfassen, nur auflisten.
   - Zum Schluss `git worktree prune`.
5. **Kurz berichten:** gemergter Branch, Push-Status, gelöschte und übersprungene Worktrees.

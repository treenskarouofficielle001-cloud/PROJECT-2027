PROJECT 2027 — starter PWA

WHAT THIS VERSION DOES
- Daily task checklist and completion percentage.
- Saves data in this browser using localStorage.
- Midnight date-based daily records; previous dates remain in history.
- Strict postponement form: reason, explanation, and next action.
- End-of-day review, goals overview, JSON export/import.
- Basic offline caching after the first successful load.

IMPORTANT LIMITATIONS
- This starter version does not yet send six scheduled push notifications.
- Data is stored only in this browser/device. Export backups regularly.
- The daily recurring task template and full goal-progress metrics need further configuration.

DEPLOYMENT
1. Extract this ZIP.
2. Create a GitHub account and a new public repository named project-2027.
3. Upload the contents of this folder (index.html, app.js, style.css, manifest.webmanifest, sw.js, README.txt) to the repository root.
4. In the repository, open Settings > Pages.
5. Under Build and deployment, choose Deploy from a branch, select main and /(root), then Save.
6. Wait for GitHub Pages to publish. Open the HTTPS URL shown there on your Android phone in Chrome.
7. In Chrome, tap the three-dot menu > Add to Home screen (or Install app if shown).
8. Open the installed app. Use Export backup periodically; importing a backup restores it.

For reliable notifications while the app is closed, the next development stage must add a push service, server-side scheduler, and notification permission flow. Do not assume browser reminders are active in this starter build.

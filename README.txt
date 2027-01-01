PROJECT 2027 — PWA installability update

This update adds valid 192x192 and 512x512 PNG icons and a complete web app manifest. It is intended to make the site eligible for Chrome's PWA installation prompt, provided all files are uploaded to the repository root and GitHub Pages serves them successfully over HTTPS.

UPDATE EXISTING GITHUB REPOSITORY
1. Open the PROJECT-2027 repository on GitHub.
2. Choose Add file > Upload files.
3. Upload/replace index.html and manifest.webmanifest.
4. Upload the entire icons folder, containing icon-192.png and icon-512.png.
5. Commit the changes to main.
6. Wait for GitHub Pages deployment to finish.
7. In Chrome, open the site, reload it, and try Install app again. If the old installability result is cached, close the tab, reopen the site, and reload.

Keep existing app.js, style.css and sw.js. This update does not require deleting browser data or the existing home-screen shortcut.

The app's records remain stored locally in the browser. This update does not add cloud sync or scheduled push notifications.

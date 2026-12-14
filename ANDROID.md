# Publishing Chess Ascent on Android (Google Play)

Chess Ascent is a Progressive Web App (PWA): it already installs on phones and works offline. To put it on the **Google Play Store**, you wrap it in a small Android "shell" called a Trusted Web Activity. No Android programming is needed.

## What you need
1. **The app hosted online** at an https address, e.g. GitHub Pages: `https://yourname.github.io/chess-ascent/`. See MONETIZE.md, step 2.
2. **A Google Play developer account:** one-time fee of $25 (about ₹2,100), at https://play.google.com/console.

## Steps (about 30 minutes)
1. Open https://www.pwabuilder.com, paste your app's URL and click **Start**.
   It checks the manifest, icons and offline support. These files are already included: `manifest.json`, `sw.js` and `img/icons/`.
2. Click **Package for stores → Android → Generate**. Use:
   - Package ID: e.g. `com.yourname.chessascent`
   - App name: Chess Ascent (or your brand)
   - Keep **Signing key: create new**. Download the zip and **back up the signing key file and its passwords**: you need them for every future update.
3. The zip contains an `.aab` file and an `assetlinks.json` file.
   - Put `assetlinks.json` in a folder named `.well-known` at the root of your website, so it's reachable at `https://yourname.github.io/.well-known/assetlinks.json`.
   - On GitHub Pages this has to be your user site repository (`yourname.github.io`). Without it, the app still works but shows a browser address bar.
4. In the Play Console, go to **Create app**, fill in the store listing (use screenshots from the app), then **Production → Create release** and upload the `.aab`.
5. Complete the content rating and data safety forms. With cloud sync off, the app collects no data; with it on, it stores email and training progress.

## Updating the app
Because the Android app loads your website, **every update you push to GitHub Pages reaches Android users automatically**. You only need a new `.aab` if you change the name, icon or package settings.

## iPhone
iOS users can use Safari → Share → **Add to Home Screen**. For the App Store, PWABuilder can also generate an iOS package, but that needs a Mac and an Apple developer account ($99 a year).

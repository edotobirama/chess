# ChessLearner for Android (Google Play)

A Trusted Web Activity: the Android app opens https://edotobirama.github.io/chess/ full screen, so every website update reaches the app automatically.
Package: `io.github.edotobirama.chess`. Google Play Billing is enabled (subscription product id `premium_monthly`).

Build: `./gradlew bundleRelease` (needs JDK 17+ and the Android SDK), then sign `app/build/outputs/bundle/release/app-release.aab` with the upload key.
Bump `versionCode` / `versionName` in `app/build.gradle` (and `twa-manifest.json`) for every new upload.
The upload key (`*.keystore`) and its password must never be committed: they are listed in `.gitignore`.

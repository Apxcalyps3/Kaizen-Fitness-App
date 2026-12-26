# Kaizen — Fitness & Workout Planner

**Kaizen** is a mobile-first, 100% offline-capable fitness and workout planner built with **React**, **TypeScript**, **Vite**, **Tailwind CSS v4**, and **Capacitor** for Android.

## Features

- **Workout Plan Builder:** Create, edit, duplicate, and delete custom workout plans with scheduled days (`Mon`–`Sun`).
- **Sets, Reps, Weight & Rest Controls:** Configure uniform sets (stepper + numeric input), reps/ranges/timed holds (e.g. `10`, `8-12`, `45s`), optional target weight (`kg`/`lbs`), rest timer presets (`30s`, `60s`, `90s`, `120s`), and reorder exercises up or down.
- **Exercise Library (44 Built-In + Custom):** Search and filter exercises by muscle group (`Chest`, `Back`, `Legs`, `Shoulders`, `Arms`, `Core`, `Cardio`) and equipment, view brief form tips, and add custom exercises.
- **Active Workout Runner:** Launch any plan to track live elapsed time, edit actual reps/weight per set, check off completed sets, and trigger an automatic **Rest Countdown Timer** (`+15s` / `Skip`) with optional sound & Android haptic feedback.
- **Workout History:** Review completed sessions with date, duration, completed sets, and expandable exercise breakdowns.
- **Offline Storage & Backup:** Stored locally on-device via `localStorage` with **JSON Export / Import** in Settings (no account or server required).

---

## Local Development (`localhost`)

```bash
npm install
npm run dev
```

Open **`http://localhost:5173`** in your browser (use mobile viewport emulation around `390×844` for a phone preview).

### Preview on Your Android Phone Over Wi-Fi

`npm run dev` runs Vite with `--host`, so it prints a **Network** URL (for example `http://192.168.1.10:5173`). Open that URL in Chrome on your phone while connected to the same Wi-Fi network.

### Run Unit Tests & Production Build

```bash
npm test
npm run build
```

---

## Get the Android `.apk` via GitHub Actions (Cloud Build)

Every push to `main` automatically runs [`.github/workflows/build-apk.yml`](.github/workflows/build-apk.yml) to test, build, sync Capacitor, and compile `app-debug.apk`.

1. Open the repository on GitHub and click the **Actions** tab.
2. Select the latest **Build Android APK** workflow run.
3. Scroll down to **Artifacts** and download **`kaizen-debug-apk`**.
4. Unzip the downloaded archive to extract **`app-debug.apk`**.

You can also trigger a manual build anytime from **Actions → Build Android APK → Run workflow**.

---

## Build the Android `.apk` Locally

Requires **JDK 21** and the **Android SDK** (e.g., via Android Studio) with `JAVA_HOME` and `ANDROID_HOME` configured:

```bash
npm run cap:sync
cd android
.\gradlew.bat assembleDebug
```

The generated APK will be at:

```text
android/app/build/outputs/apk/debug/app-debug.apk
```

---

## Sideload the `.apk` on an Android Phone

1. Transfer `app-debug.apk` to your phone (USB cable, Google Drive, email, etc.).
2. Tap `app-debug.apk` on your phone to install.
3. If prompted, enable **Allow from this source / Install unknown apps**.
4. Open **Kaizen** and use it completely offline.

# 改善 Kaizen — Offline-First Fitness, Nutrition & Outdoor Training

**Kaizen** (`v1.6.1`) is a mobile-first, 100% offline-first fitness, nutrition, and outdoor training tracker for **Android** and **Web**, designed in a calm matte greenscale **Light & Dark** UI. Built with **React 19**, **TypeScript**, **Vite**, **Tailwind CSS v4**, **Leaflet**, and **Capacitor**.

> Continuous daily improvement — no account, no cloud lock-in, works completely offline.

---

## Features

- **Plans, Routines, Sharing & Smart Generator:** Group individual workout plans into **Routines** to activate or pause entire training splits in one tap. Edit or rename plans inline, **Import & Export** individual plans as portable `.json` files (bundling custom exercises), follow research-backed multi-week **Programs**, or use the equipment-aware **Smart Generator** to build plans tailored to what you own.
- **Readiness Gate & Daily Dashboard:** Get a daily readiness assessment driven by sleep, recovery vitals, and protein intake, alongside a weekly session progress ring, activity calendar, streak tracking, and switchable `12-Hour` / `24-Hour` clock format.
- **Active Workout (Checklist & Guided Mode):** Train in flexible **Checklist** mode or hands-free **Guided** mode with **Voice Coach**. Supports `1× Total` / `2× Per Hand` weight modes, `+Strap` weight, `L/R` unilateral reps, Skip/Undo, automatic **Rest Countdown Timer** with sound & Android haptic feedback, and a quick **Music Bar** launcher.
- **Curated Exercise Library (196 Built-In + Custom):** Bundled form GIFs, 3-step form cues, common mistakes, difficulty/equipment/training-style filters, custom exercise creation, and interactive **Target Muscle Visuals** with a zoom viewer (`100%` / `140%` / `180%`).
- **Body, Steps & Live GPS Outdoor Tracker:** Track daily steps with an editable weekly/monthly **Step Calendar**, record outdoor/cycling sessions with live **Leaflet** GPS route maps, review saved route previews and Google Maps links, and export **GPX / TCX** files for Strava, Garmin Connect, Komoot, AllTrails, or Intervals.icu.
- **Health Vitals & Offline Nutrition:** Track birthdate (auto age), height, auto-calculated **BMI / BMR / TDEE**, and timestamped weight, sleep, heart rate, HRV, and blood pressure logs with trend charts. Log meals from a scrollable offline food catalog with macro filters, pinned favorites, online search when connected, and a 14-day **Calorie Trend** chart.
- **Android Health Connect & Integrations:** Sync steps, workouts, weight, nutrition, sleep, heart rate, HRV, and blood pressure through **Android Health Connect**, and import historical workout logs offline via **Strong / Hevy CSV** import.
- **Privacy, Backups & In-App Updates:** All data stays locally on-device (`localStorage`) with **Automatic Local Backup** (Daily/Weekly snapshots), **JSON Export / Import**, local Android workout reminders, and an in-app **Check for Updates** checker backed by **GitHub Releases** (1-tap APK download, cached check timestamp, passive 24h update indicator dot, and clean offline fallback).

---

## Tech Stack

- **UI & State:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons
- **Build & Test:** Vite 8, Vitest, Testing Library
- **Maps & Routes:** Leaflet (live GPS outdoor tracker + GPX/TCX export)
- **Mobile Runtime:** Capacitor 9 (`@capacitor/android`, `app`, `geolocation`, `haptics`, `local-notifications`, `status-bar`)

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

## Get the Android `.apk`

### Option 1: GitHub Releases (Recommended)

- Download the latest signed/built APK directly from the repository's **Releases** page, **or**
- Inside the app, open **About & Help → About** (or **Settings → App Updates**) and tap **Check for Updates** for a 1-tap APK download when a newer release is available.

### Option 2: GitHub Actions (Cloud Build)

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

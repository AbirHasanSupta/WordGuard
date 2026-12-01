# WordGuard

**WordGuard** is a private, 100% on-device Android app that monitors your typing in real time to alert on or automatically remove blocked words, misspellings, and obfuscated variants across the apps you choose.

---

## Features

- **Real-Time Typing Protection** — Uses an Android `AccessibilityService` (`WordGuardService`) with zero-delay removal for completed/pasted words and configurable cursor response speed (`140ms`, `220ms`, or `350ms`).
- **Delete or Mask / Replace** — Choose between deleting restricted words outright or replacing them with `****` (or any custom text).
- **Three Rule Modes** — Choose **Alert** (notification + vibration), **Restrict** (auto-delete or mask typed text, with optional clipboard cut fallback), or **Both**.
- **Smart Misspelling & Romanized Phonetics** — Catches exact matches, word suffixes (`-ing`, `-ed`, `-s`, `-er`), leet-speak (`b@d`, `h3ll`), repeated letters (`baaad`), censored symbols (`f*ck`, `f**k`), diacritics, space/symbol-separated letters (`f u c k`, `f.u.k`), common typos, and Romanized/Banglish/Hinglish phonetic equivalents (`bh`/`v`, `ph`/`f`, `ck`/`k`, `kh`/`k`, `oo`/`u`, `ee`/`i`, `z`/`j`, `q`/`k`).
- **PIN & Biometric Lock** — Optional fingerprint/PIN protection (`expo-local-authentication`) before opening Rules, Settings, App Details, or pausing monitoring.
- **Per-App Control** — Enable or disable monitoring per installed/system app, set an app to **Alert only**, and create app-specific or global word rules.
- **Easy Rule Management** — Quick-add from Home, live sentence testing with sanitized preview, tap-to-edit rules, and multi-select batch enable/disable/delete.
- **Stats, History & Retention** — 7-day activity chart, top matched words and apps, searchable/filterable detection log, JSON export, auto-delete retention (`7 days`, `30 days`, or keep all), and a toggle to disable history logging completely.
- **Backup & Restore** — Export and import rules as JSON.
- **Background Keep-Alive** — Runs a persistent foreground status service (`GuardForegroundService`) so protection stays active even if the app is swiped away from Recents (stopped only by Force Stop or toggling off).

---

## Privacy & Permissions

- **100% On-Device:** WordGuard never sends typed text over the network or saves raw typed messages. Only the matched rule word, app package, action status, and timestamp are stored locally in SQLite (`wordguard.db`).
- **Required Android Setup (for sideloaded APKs):**
  1. **Allow Restricted Settings (Android 13+):** If the Accessibility toggle is greyed out after sideloading, open **App Info → `⋮` menu → Allow restricted settings**.
  2. **Accessibility Service:** Enable **WordGuard** in Android Accessibility Settings.
  3. **Notifications & Unrestricted Battery:** Recommended so alert notifications appear and the OS does not kill background protection after restarts.

---

## Tech Stack

- **App Framework:** Expo SDK 58 (`expo-router`, React 19, React Native 0.88, TypeScript)
- **Native Android Module:** Local Kotlin Expo module in `modules/wordguard` (`WordGuardModule`, `WordGuardService`, `GuardForegroundService`, `Matcher`, `Db`, `Prefs`)

---

## Project Structure

```text
app/
  _layout.tsx            # Root layout, startup permission check & keep-alive sync
  (tabs)/
    _layout.tsx          # Bottom tab bar with safe-area insets
    index.tsx            # Home dashboard, status, quick-add & 7-day stats
    apps.tsx             # Installed/system app toggles
    rules.tsx            # Live rule tester & rule manager
    history.tsx          # Searchable detection log & JSON export
    settings.tsx         # Protection toggles, speed presets, permissions & backup
  detail/[pkg].tsx       # Per-app settings and scoped rules
src/
  RuleManager.tsx        # Add/edit/multi-select rule manager
  AppPicker.tsx          # Modal app selector
  ui.tsx                 # Dark theme UI components
  apps.ts                # Installed apps cache & name helper
  useWG.ts               # Focus + AppState reactive hook
modules/wordguard/
  index.ts               # TypeScript bindings for native module
  android/               # Kotlin AccessibilityService, ForegroundService, SQLite & Matcher
```

---

## Getting Started

### Prerequisites
- Node.js 20+
- Expo / EAS CLI (`npm install -g eas-cli`)
- An Expo account (`eas login`) for cloud APK builds

### Install & Verify Locally

```bash
npm install
npx tsc --noEmit
npx expo-doctor
```

### Build Android APK (EAS)

```bash
eas build -p android --profile preview
```

Build profiles configured in `eas.json`:
- `development` — Development client APK
- `preview` — Standalone internal distribution APK
- `production` — Play Store AAB (`app-bundle`)

# Habla – Spanisch lernen mit KI-Tutor

**Habla** ist eine mobile-first Progressive Web App (PWA), um gesprochenes Spanisch (mexikanisch) mit einem KI-Tutor zu üben. 100 % kostenlos hostbar (Vercel Free Tier), keine Serverkosten.

![Habla Screenshot](docs/screenshot.png)

---

## ✨ Features

- **KI-Tutor (OpenRouter)** – Du bringst deinen eigenen API-Key mit (lokal im Browser gespeichert)
- **Spracherkennung (STT)** – Web Speech API, Push-to-Talk, Live-Transkript, bearbeitbar vor Absenden
- **Sprachausgabe (TTS)** – `speechSynthesis`, bevorzugt `es-MX` Stimme, einstellbar (Geschwindigkeit, Auto-Play, Wiederholen)
- **Einstufungstest** – ca. 8–12 Runden, ermittelt dein CEFR-Level (A1–B2)
- **Adaptive Konversation** – Tutor passt Level kontinuierlich an, merkt sich Vokabeln & Fehler
- **Korrekturen** – max 1–2 pro Runde, inline: *Original → Korrigiert → Grund*
- **Neue Vokabeln** – 1–3 pro Antwort, **fett** markiert, antippen für Bedeutung/Beispiel/zu Liste hinzufügen
- **Flashcards & Spaced Repetition** – Wiederholung nach SM-2-Algorithmus
- **Fortschritt** – Level-Verlauf (Chart), Korrektur-Kategorien, Sitzungs-Historie, Statistiken
- **Datenhoheit** – Alles lokal (IndexedDB via Dexie), JSON-Export/Import, „Alle Daten löschen“
- **PWA** – Installierbar auf Android (Chrome), Offline-fähig (Service Worker)
- **Dark Mode**, **Deutsch/Spanisch** (UI), barrierearm, Inline-Hilfe (?) bei jeder Einstellung

---

## 🚀 Schnellstart (Lokal)

```bash
# Repository klonen
git clone https://github.com/DEIN-USERNAME/habla.git
cd habla

# Abhängigkeiten installieren
npm install

# Dev-Server starten (https://localhost:5173)
npm run dev
```

Öffne `http://localhost:5173` im Browser. Für Spracheingabe **HTTPS** nötig → sieh „PWA testen“ unten.

---

## ☁️ Deployment auf Vercel (Free Tier)

### 1. Repository auf GitHub pushen
```bash
git init
git add .
git commit -m "Initial commit: Habla PWA"
git branch -M main
git remote add origin https://github.com/DEIN-USERNAME/habla.git
git push -u origin main
```

### 2. Vercel-Projekt erstellen
1. Gehe zu [vercel.com](https://vercel.com) → „Add New Project“
2. Importiere dein GitHub-Repo `habla`
3. Framework Preset: **Vite** (wird auto-erkannt)
4. Build Command: `npm run build` ✓
5. Output Directory: `dist` ✓
6. Install Command: `npm install` ✓
7. **Deploy** klicken

### 3. PWA funktioniert sofort
- Vercel serviert `dist/` mit korrekten Headers
- `vite-plugin-pwa` generiert `manifest.webmanifest` & Service Worker automatisch
- HTTPS ist auf Vercel Standard → **Spracherkennung funktioniert!**

### 4. (Optional) Custom Domain
- Vercel Dashboard → Project → Settings → Domains → Add

---

## 📱 PWA auf Android (Chrome) installieren

### Variante A: Aus Chrome-Menü
1. Öffne deine Vercel-URL in **Chrome auf Android**
2. ⋮ Menü (rechts oben) → **„App installieren“** / **„Zum Startbildschirm hinzufügen“**
3. Bestätigen → Icon erscheint auf Homescreen

### Variante B: Über „Installieren“-Banner
- Nach kurzer Zeit erscheint unten ein Banner: **„Habla installieren“** → Tippen

### Variante C: Aus Chrome-Flags (für Entwickler)
```bash
chrome://flags/#enable-desktop-pwas
chrome://flags/#enable-pwa-installability-signals
```
Beide auf **Enabled** → Relaunch → Installation sofort verfügbar.

---

## 🔑 OpenRouter API-Key einrichten

1. Registriere dich kostenlos auf [openrouter.ai](https://openrouter.ai)
2. Erstelle einen API-Key: Dashboard → Keys → Create Key
3. In Habla: ⚙️ Einstellungen → **API-Schlüssel** → Key einfügen → **Verbindung testen**
4. Modell wählen (Presets: `gpt-4o-mini`, `llama-3.1-70b`, `mixtral-8x7b` oder Custom)

> **Wichtig:** Der Key verlässt **niemals** deinen Browser (nur `localStorage`). Kein Backend, kein Logging.

---

## 🏗️ Tech Stack

| Bereich | Technologie |
|---------|-------------|
| Build | Vite 6 + TypeScript |
| UI | React 19 + Tailwind CSS 3 |
| State | React Hooks + Dexie (IndexedDB) |
| PWA | `vite-plugin-pwa` (Workbox) |
| API | OpenRouter (OpenAI-kompatibel) |
| Speech | Web Speech API (`SpeechRecognition`, `speechSynthesis`) |
| Validation | Zod |
| Icons | Lucide React |
| Charts | Recharts |

---

## 📁 Projektstruktur

```
habla/
├── public/                 # PWA Icons, manifest
├── src/
│   ├── components/         # Wiederverwendbare UI-Komponenten
│   │   ├── HelpPopover.tsx
│   │   └── SettingsPanel.tsx
│   ├── hooks/              # Custom React Hooks
│   │   ├── useSettings.ts
│   │   ├── useSpeech.ts
│   │   ├── useStore.ts
│   │   └── useTutor.ts
│   ├── i18n/               # Übersetzungen (de/es)
│   │   ├── de.ts
│   │   ├── es.ts
│   │   └── index.ts
│   ├── pages/              # Seiten-Komponenten
│   │   ├── HomePage.tsx
│   │   ├── ChatPage.tsx
│   │   ├── ProgressPage.tsx
│   │   ├── LevelTestPage.tsx
│   │   └── OnboardingPage.tsx
│   ├── services/           # Externe Services
│   │   ├── openrouter.ts   # API Client mit Retry/Backoff
│   │   ├── speech.ts       # STT/TTS Interfaces + Browser-Impl
│   │   └── tutor.ts        # Tutor-Logik, Prompts, Level-Test
│   ├── store/
│   │   └── db.ts           # Dexie DB Schema + Helpers
│   ├── types/
│   │   └── index.ts        # TypeScript Typen
│   ├── App.tsx             # Root: Routing, Header, Bottom Nav
│   ├── main.tsx            # Entry Point
│   └── index.css           # Global Styles (Tailwind)
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── tailwind.config.js
└── postcss.config.js
```

---

## 🛠️ Verfügbare Scripts

```bash
npm run dev          # Dev-Server (Port 5173)
npm run build        # Production Build → dist/
npm run preview      # Build lokal testen (Port 4173)
npm run lint         # ESLint (falls konfiguriert)
npm run typecheck    # tsc --noEmit
```

---

## 🗄️ Daten-Modell (IndexedDB / Dexie)

| Tabelle | Inhalt |
|---------|--------|
| `settings` | API-Key, Model, STT/TTS-Einstellungen, UI-Sprache, Theme |
| `profile` | LearnerProfile: Level, bekannte Wörter, Fehler-Muster, Interessen, Fakten |
| `sessions` | Chat-Sessions mit Nachrichten, Korrekturen, neuen Wörtern |
| `vocabulary` | Vokabelkarten mit SM-2 Spaced Repetition Daten |
| `levelHistory` | Level-Schätzungen pro Sitzung (für Chart) |
| `recurringErrors` | Fehler-Kategorien mit Häufigkeit |

**Export/Import:** JSON-Datei mit allen Tabellen.  
**Löschen:** Ein Klick → alles weg (kein Undo).

---

## 🎯 Meilensteine (Roadmap)

- [x] **M1** – Projekt-Setup, PWA, Types, i18n, DB, Settings-Panel
- [x] **M2** – STT/TTS Services, Feature Detection, OpenRouter Client
- [x] **M3** – Tutor-Prompts, Level-Test, JSON-Validierung (Zod)
- [x] **M4** – Chat UI, Home, Progress, Onboarding, Level-Test Pages
- [x] **M5** – Session-Persistenz, Summary, Profile-Updates, Memory
- [ ] **M6** – Flashcards (SM-2), Vocab-Review-Modus, Export/Import UI
- [ ] **M7** – Polish: Accessibility, Offline-Fallback, Error-Boundaries, Tests

---

## 🧪 Testing

```bash
# Type-Check
npm run typecheck

# Build-Test
npm run build
npm run preview
```

**Manuelle Tests (Android Chrome):**
1. PWA installieren → Offline öffnen → funktioniert?
2. Mikrofon-Berechtigung erteilen → Spracheingabe testen
3. TTS-Stimme `es-MX` prüfen → Fallback auf `es-*`
4. Einstufungstest durchlaufen (8–12 Runden)
5. Korrekturen & neue Wörter prüfen
6. Daten exportieren → Import in zweitem Browser-Profil

---

## 🔒 Datenschutz & Sicherheit

- **Kein Backend** – Alles läuft im Browser
- **API-Key** – Nur `localStorage`, nie im Netzwerk (außer an OpenRouter)
- **Keine Analytics**, kein Tracking
- **HTTPS only** – Spracherkennung braucht sicheren Kontext
- **CSP** – Via `vite-plugin-pwa` / Vercel Headers

---

## 🤝 Contributing

1. Fork → Branch `feature/xyz`
2. Commits: Conventional Commits (`feat:`, `fix:`, `chore:`)
3. PR öffnen → Review → Merge

---

## 📄 Lizenz

MIT License – frei für privat & kommerziell.

---

## 🙏 Danksagungen

- [OpenRouter](https://openrouter.ai) – Unified LLM API
- [Dexie.js](https://dexie.org) – IndexedDB Wrapper
- [vite-plugin-pwa](https://github.com/vite-pwa/vite-plugin-pwa) – PWA made easy
- [Tailwind CSS](https://tailwindcss.com) – Utility-first CSS
- [Lucide](https://lucide.dev) – Schöne Icons

---

**Viel Spaß beim Spanisch lernen!** 🇲🇽

*¿Listo para hablar?*
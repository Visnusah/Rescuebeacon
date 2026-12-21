# 🚨 RescueBeacon — Offline-Resilient Trekker Safety Platform

> **Every checkpoint, a lifeline.**  
> QR checkpoint logging • Offline-first outbox • ML-informed transit prediction • Coordinator search-zone escalation • Liquid-glass iOS design.

[![Expo SDK](https://img.shields.io/badge/Expo-SDK%2058-000?style=for-the-badge&logo=expo&logoColor=white)](https://expo.dev)
[![Bun](https://img.shields.io/badge/Bun-Fast%20&%20Modern-000?style=for-the-badge&logo=bun&logoColor=white)](https://bun.sh)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![React Native](https://img.shields.io/badge/React_Native-Native-61DAFB?style=for-the-badge&logo=react&logoColor=white)](https://reactnative.dev)
[![Zustand](https://img.shields.io/badge/Zustand-State%20Mgmt-FF8C00?style=for-the-badge)](https://zustand-demo.pmnd.rs)
[![Expo Router](https://img.shields.io/badge/Expo_Router-File-based-000?style=for-the-badge)](https://docs.expo.dev/router/introduction)

---

## 📖 Table of Contents

<details>
<summary>Click to expand navigation</summary>

- [🎯 What is RescueBeacon](#-what-is-rescuebeacon)
- [✨ Key Features](#-key-features)
- [📱 Screens & User Flows](#-screens--user-flows)
- [🏗️ System Architecture](#️-system-architecture)
- [📦 Domain Entities & Data Dictionary](#-domain-entities--data-dictionary)
- [🎨 Design System](#-design-system)
- [🛡️ Fault Isolation & Safety](#️-fault-isolation--safety)
- [🚀 Getting Started](#-getting-started)
- [📖 How to Use the Software](#-how-to-use-the-software)
- [📁 Project Structure](#-project-structure)
- [🗺️ Roadmap](#️-roadmap)
- [🤝 Contributing](#-contributing)
- [🔐 Security & Secrets](#-security--secrets)
- [📄 License](#-license)

</details>

---

## 🎯 What is RescueBeacon

RescueBeacon is a mobile-first safety platform for trekkers, hikers, and outdoor adventurers. Built with **Expo Router** and **Bun**, it lets groups log their progress at QR-marked checkpoints along a route, predicts transit times between stops, detects when a group is overdue, and escalates to coordinators or search zones when something goes wrong — all while working **offline-first** with an automatic sync outbox.

| Capability | What it does |
|---|---|
| 📍 QR Checkpoint Logging | Scan route QR codes to mark start, continue, return, split, or SOS events |
| 📶 Offline-First Outbox | Events queue locally when there's no signal and auto-sync when reconnected |
| 🔮 ML Transit Prediction | Expected segment duration with 10th/90th percentile bounds for Yellow vs Orange escalation |
| 🚨 Escalation Alerts | Green → Yellow → Orange → Red status driven by lateness, battery silence, headcount mismatch, or manual SOS |
| 🔍 Search Zones | GeoJSON polygons and confidence radii generated around the last-known segment for SAR teams |
| 👥 Group Management | Create groups, assign leaders, track members, declare headcounts at every scan |
| 🔐 Account & Safety Profile | OTP email verification, emergency contacts, altitude experience, privacy consent ledger |
| 🧬 Demo Auth Swap | Repository-inverted auth — swap Demo → Firebase Auth + Express backend with **zero UI changes** |

---

## ✨ Key Features

| Feature | Icon | Description |
|---|---|---|
| **Aurora Glass UI** | 🧊 | Liquid-glass dark theme optimized for outdoor glare and battery life; Light mode supported |
| **Fault-Tolerant UI** | 🛡️ | Every card & module wrapped in `SafeWidget` — one crash never takes down the whole app |
| **Non-Throwing Contracts** | ✅ | All services return `Result<T, E>` instead of throwing untyped exceptions |
| **Biometric Sign-In** | 👁️ | Face ID / Touch ID with graceful Expo Go / simulator fallback |
| **6-Digit OTP** | 🔢 | Shared `OtpInput` for email verification and password reset with countdown & resend |
| **Glove-Safe Touch** | 🧤 | ≥52px touch targets, high-contrast mode, reduced motion support |
| **Progressive Onboarding** | 📝 | 4-step registration: Account → OTP → Safety Profile → Privacy Consent |

---

## 📱 Screens & User Flows

### Authentication Flow

```
┌─────────────┐      ┌──────────────────┐      ┌─────────────────────┐
│   Splash    │─────▶│   Login / Demo   │─────▶│   Register (4 steps)│
│  (session   │      │   quick-fill     │      │   1. Account        │
│   routing)  │      │   Face ID / TDID │      │   2. Email OTP      │
└─────────────┘      └──────────────────┘      │   3. Safety Profile │
                                               │   4. Privacy Consent│
                                               └─────────┬───────────┘
                                                         │
                                          ┌──────────────┴──────────────┐
                                          ▼                             ▼
                                   ┌───────────────┐          ┌─────────────────┐
                                   │   Forgot      │          │   Main App Shell│
                                   │   Password    │          │   (Tabs)        │
                                   └───────────────┘          └─────────────────┘
```

### Main App Tabs

| Tab | Screen | Purpose |
|-----|--------|---------|
| 🏠 Home | `TripHomeScreen` | Active trip overview, status ring, upcoming checkpoints |
| 👥 Group | `group.tsx` | Group members, leader, declared headcount |
| 📸 Scan | `scan.tsx` | QR checkpoint scanner panel |
| 📋 Activity | `activity.tsx` | Scan event history & outbox sync status |
| 👤 Profile | `profile.tsx` | Safety profile, biometrics, theme settings |

### Trek Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Planning: Start Trek flow
    Planning --> Started: Scan "start" QR
    Started --> InTransit: Scan "continue" QR
    InTransit --> Stopped: Scan "return" QR
    InTransit --> Split: Scan "split" QR (child group)
    Started --> SOS: Scan "sos" QR / manual SOS
    SOS --> Escalation: Red level alert
    Stopped --> [*]: Group returned
    Split --> [*]: Re-join or independent
```

---


## 🛡️ Fault Isolation & Safety

In safety-critical outdoor apps, a crash in an illustration, telemetry badge, or optional biometric module must **never** take down the login screen, SOS flow, or navigation shell.

### Five Isolation Layers

| Layer | Mechanism | What it protects |
|-------|-----------|------------------|
| 1️⃣ Component-level | `SafeWidget` / `ComponentBoundary` | Individual cards, illustrations, biometric modules |
| 2️⃣ Root app safety net | `_layout.tsx` top-level boundary | Entire navigation tree — clean recovery UI instead of crash screen |
| 3️⃣ Non-throwing contract | `Result<T, E>` boundary | `signIn`, `verifyOtp`, `resetPassword`, `storage.getItem` — explicit failure handling at compile time |
| 4️⃣ Safe platform adapters | `src/core/platform/` | Biometrics, haptics, storage, battery, camera, network — graceful degradation |
| 5️⃣ Independent UI primitives | `src/components/` | `OtpInput`, `GlassTextInput`, `GlassButton`, `PasswordStrengthBar`, `StatusPill`, `AuroraBackground` |

### Storage Safety

`AsyncStorage` is wrapped with JSON safety checks and an automatic **in-memory fallback `Map`** if device storage is corrupted or unavailable — the app never dies from a storage failure.

---

## 🚀 Getting Started

### Prerequisites

- **Bun** `>= 1.1` — `bun --version`
- **Node.js LTS** (required alongside Bun by some Expo CLI template/prebuild helpers)
- **Expo Go** installed on your physical iPhone (iOS) or iOS Simulator

### Install & Run

From the workspace root:

```bash
# Install dependencies
bun run mobile:install

# Start Metro for Expo Go
bun start

# Or start with Tunnel (different Wi-Fi network)
bun --cwd apps/mobile expo start --tunnel
```

Scan the QR code in your terminal using your iPhone Camera / Expo Go app. Ensure your Mac and iPhone are on the same Wi-Fi network, or pass `--tunnel` if on separate networks.

### Verify Code Quality

```bash
# TypeScript typecheck
bun run typecheck

# Lint
bun run lint

# Tests
bun run test
```

### Lockfile Hygiene

Only `bun.lockb` (or `bun.lock`) should exist in `apps/mobile/`. Do **not** commit `package-lock.json` or `yarn.lock`, as EAS Build / Expo CLI auto-detects the package manager from the lockfile.

---

## 📖 How to Use the Software

### 1. First Launch & Session Routing

On first launch, you'll see the **Splash Screen** with an animated aurora gradient and trail beacon. The app checks for an existing local auth session:

- **No session** → routes to Login / Register
- **Existing session** → routes directly to the Main App Shell

### 2. Sign Up (4 Steps)

1. **Account Creation** — Enter full name, email, and password with real-time password strength validation.
2. **Email OTP Verification** — A 6-digit demo code is sent. Enter it in the `OtpInput`, with countdown timer and resend option (45s cooldown, max 5 attempts).
3. **Safety Profile** — Add phone, emergency contact (name, relation, phone, email), altitude experience level, blood type, and medical notes.
4. **Privacy Consent** — Granular toggles for checkpoint log sharing, group status visibility, and battery level inclusion. Required to activate treks.

### 3. Sign In

- Enter email/password, or use **Demo quick-fill** for testing.
- Toggle password visibility.
- Enable **Face ID / Touch ID** for quick sign-in on supported devices (graceful fallback in Expo Go / simulator).
- Forgot Password? Use the reusable OTP flow (same `OtpInput` component as sign-up).

### 4. Start a Trek

From the Home tab:

1. Tap **Start Trek** to enter the trek setup flow.
2. **Choose Route** — select from registered trekking corridors (e.g., "Langtang Valley Loop").
3. **Build Plan** — set declared fitness level (`casual` / `steady` / `fast`) which feeds the ML transit model.
4. **Add Group** — define group size, add members with roles (leader / member).
5. **Review & Start** — confirm itinerary and scan the "start" QR at your first checkpoint.

### 5. Scan Checkpoints

During the trek, scan QR codes at each checkpoint:

| Scan Action | When to Use |
|-------------|-------------|
| `start` | Beginning of the trek at the first checkpoint |
| `continue` | Passing through an intermediate checkpoint |
| `return` | Ending the trek / returning to base |
| `split` | Group splits into subgroups (creates child group) |
| `sos` | Manual emergency SOS trigger |

Each scan records: headcount declared, members detected, battery level (if consented), itinerary version, and timestamp. Events are queued offline and auto-sync when connectivity returns.

### 6. Monitor Status & Escalations

- **Green** — On schedule, all members present.
- **Yellow** — Late / in transit beyond predicted lower bound.
- **Orange** — Verifying — approaching upper bound or headcount mismatch.
- **Red** — SOS Active — manual SOS or critical overdue.

When escalation triggers, coordinators receive notifications and a **Search Zone** (GeoJSON polygon + confidence radius) is generated around the last-known segment for SAR teams.

### 7. Profile & Settings

- View and edit your Safety Profile.
- Toggle biometrics on/off.
- Switch between Dark / Light / System theme.
- Enable/disable High-Contrast and Reduced Motion modes.

---  



## 📁 Project Structure

```
rescuebeacon/
├── apps/
│   └── mobile/                       # Expo SDK 58 + Expo Router + Bun (Traveler App)
│       ├── expo-env.d.ts             # Expo TypeScript types (do not edit)
│       ├── package.json
│       ├── bun.lockb                 # Bun lockfile (only lockfile committed)
│       ├── app.json                  # Expo app configuration
│       ├── src/
│       │   ├── app/                  # Expo Router routes (thin wrappers only)
│       │   │   ├── index.tsx
│       │   │   ├── _layout.tsx
│       │   │   ├── (auth)/           # Auth routes: login, register, onboarding, forgot-password
│       │   │   └── (app)/            # Main app routes: tabs, trek status, start-trek, component-kit
│       │   ├── features/             # Screen-level flows & feature hooks
│       │   │   ├── auth/             # Auth screens, hooks, components
│       │   │   ├── profile/          # Profile screen
│       │   │   └── trek/             # Trek screens, steps, components, hooks
│       │   ├── components/           # Reusable presentational UI kit
│       │   │   ├── inputs/           # OtpInput, GlassTextInput, GlassButton, etc.
│       │   │   ├── feedback/         # StatusPill, OfflineBanner, DemoNoticeBanner
│       │   │   ├── layout/           # GlassCard, AuroraBackground, StepProgressHeader
│       │   │   ├── status/           # StatusRing
│       │   │   └── illustrations/    # TrekIllustrations, OnboardingArtwork, BeaconBadge
│       │   ├── state/                # Zustand state stores
│       │   ├── services/             # Concrete adapters (DemoAuth, DemoTrek)
│       │   │   ├── auth/
│       │   │   └── trek/
│       │   ├── domain/               # Pure TypeScript (zero framework imports)
│       │   │   ├── entities/         # User, SafetyProfile, Route, Checkpoint, Group, ScanEvent, etc.
│       │   │   ├── validators/       # Auth & trek validators (with tests)
│       │   │   ├── formatters/       # Trek time formatters
│       │   │   ├── status/           # Trek status logic (with tests)
│       │   │   ├── repositories/     # IAuthRepository, ITrekRepository
│       │   │   └── ...
│       │   └── core/                 # Theme, errors, platform, result contract
│       │       ├── theme/            # ThemeContext, tokens
│       │       ├── errors/           # AppError, SafeWidget, ComponentBoundary
│       │       ├── platform/         # biometrics, haptics, storage, battery, camera, network
│       │       ├── result/           # Result<T, E>
│       │       └── config/           # env configuration
│       └── ...
├── docs/
│   ├── ARCHITECTURE.md               # Industrial modular architecture & fault-isolation rules
│   ├── DESIGN_SYSTEM.md              # Liquid-glass iOS tokens, typography, & accessibility rules
│   ├── ENTITIES_AND_ATTRIBUTES.md    # Complete data dictionary (all entities, enums, constraints)
│   └── EXPO_BUN_SETUP.md             # Bun + Expo Go developer setup & troubleshooting
├── UIDesignOfAllScreen/              # Phase 0–6 UI design reference screenshots
├── RescueBeacon_Full-Stack_Build_Plan.md
├── learn.md
└── package.json                      # Root convenience scripts for Bun
```

---

## 🗺️ Roadmap

Compared to the initial `RescueBeacon_Full-Stack_Build_Plan.md`:

| Phase | Focus | Key Deliverables |
|-------|-------|------------------|
| **Phase 0** | Foundations | Component kit, design system, theme context, fault isolation |
| **Phase 1** | Auth & Safety Profile | OTP verification, safety profile, privacy consent, demo auth |
| **Phase 2** | Routes & Checkpoints | Route registry, QR checkpoint payloads, checkpoint scanning |
| **Phase 3** | Groups & Itineraries | Group creation, member tracking, versioned itineraries |
| **Phase 4** | Transit Prediction | ML segment duration predictions, Yellow/Orange boundaries |
| **Phase 5** | Offline Outbox | Queue-and-sync, delivery states, conflict resolution |
| **Phase 6** | Escalation & Search Zones | Escalation alerts, email notifications, GeoJSON search zones |

### Planned Backend Swap

When Firebase Auth + Express backend are ready:
1. Implement `FirebaseAuthService` conforming to `IAuthRepository`.
2. Register it in `src/services/auth/index.ts`.
3. **Zero screen changes required** — repository inversion handles the swap.

---

## 🤝 Contributing

Contributions are welcome! Please:

1. Fork the repository.
2. Create a feature branch (`git checkout -b feature/your-feature`).
3. Commit your changes (`git commit -m 'feat: add your feature'`).
4. Push to the branch (`git push origin feature/your-feature`).
5. Open a Pull Request.

### Development Guidelines

- All domain code must have **zero framework imports**.
- Routes must contain **no business logic**.
- Services return `Result<T, E>` — never throw untyped exceptions.
- New UI components should be wrapped in `SafeWidget` where appropriate.
- Respect the design system: glass surfaces, ≥52px touch targets, reduced motion support.
- Run `bun run typecheck` and `bun run lint` before submitting.

---

## 🔐 Security & Secrets

⚠️ **This README intentionally contains no secrets, API keys, passcodes, or credentials.**

- All sensitive configuration lives in `src/core/config/env.ts` and environment variables — never committed.
- `expo-env.d.ts` is in `.gitignore` and should not be edited or committed.
- Demo OTP hint codes (`demoHintCode`) are populated **only** in demo mode and are stripped in production builds.
- Do not commit `.env`, `*.key`, `*.pem`, or any `google-services.json` / `GoogleService-Info.plist` files.

---

## 📄 License

This project is private and proprietary. All rights reserved.

---

<div align="center">

**Built with ❤️ for safer trails.**  
*RescueBeacon — Every checkpoint, a lifeline.*

[🔝 Back to top](#-table-of-contents)

</div>


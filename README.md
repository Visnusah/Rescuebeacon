# RescueBeacon

**Every checkpoint, a lifeline.**

RescueBeacon is a trekking safety app for Nepal. Hikers scan a QR sign at each checkpoint, and the app keeps working without signal. If a group runs late, rescue coordinators can see which stretch of trail to search first.

[![Expo SDK 58](https://img.shields.io/badge/Expo-SDK_58-000020?logo=expo&logoColor=white)](https://expo.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Bun](https://img.shields.io/badge/Bun-1.1+-000000?logo=bun&logoColor=white)](https://bun.sh)

> RescueBeacon does not replace emergency services. If you have signal, call local rescue directly.

## Features

- **Plan a trek:** scan the base station's QR code, choose a route, set arrival times and add your group.
- **Check in by QR:** log each checkpoint with a headcount, then continue, split the group or turn back.
- **Works offline:** check-ins and SOS alerts wait on the phone and send when signal returns.
- **Realistic arrival times:** each leg shows when most groups arrive, and the plan warns about legs that are too fast or end after dark.
- **Live status:** one colour shows how the trek is going, worked out on the phone.
- **SOS:** hold for three seconds to send the last checkpoint, headcount and battery level.
- **Safety profile:** contact number, blood group, medical notes and a separate emergency contact, with a choice of what is shared.
- **Made for the trail:** dark and light themes, large touch targets, a glove mode and reduced motion.

## How status works

| Status | When |
|---|---|
| Green: on schedule | No later than nine groups in ten would be |
| Yellow: late, in transit | Later than that. The check-in may still be on its way |
| Orange: verifying | Late enough that a coordinator checks on the group |
| Red: SOS active | Someone in the group raised an SOS |

The times come from a formula fitted to about 4,000 recorded hikes, mostly in the Alps. It uses distance, climb, altitude, group size and the pace the group has shown so far, and works without signal. It has not been validated on treks in Nepal.

## Getting started

You need [Bun](https://bun.sh) 1.1 or newer and Expo Go on your phone.

```bash
git clone https://github.com/Visnusah/Rescuebeacon.git
cd Rescuebeacon
bun install
bun run start
```

Scan the QR code in the terminal with the phone's camera. The phone and the computer must be on the same Wi-Fi.

Without any settings the app runs in **demo mode**: everything stays on the phone, and no account or server is needed.

### Real accounts

Copy the example file and fill it in. It lists every setting with a short explanation.

```bash
cp .env.example .env.local
```

| Variable | Purpose |
|---|---|
| `EXPO_PUBLIC_AUTH_MODE` | `firebase` for real accounts, `demo` for offline demo mode |
| `EXPO_PUBLIC_FIREBASE_*` | Firebase web app config |
| `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | Google sign-in on iPhone |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | Google sign-in on Android |
| `EXPO_PUBLIC_API_URL` | Deployed API; leave empty to use port 4000 on the development computer |

Real accounts also need the RescueBeacon API, which is not part of this repository.

### Android and Google sign-in

Google sign-in on Android doesn't work in Expo Go. It needs a development build, and the app's package name and SHA-1 fingerprint registered in Firebase.

```bash
eas build -p android --profile development
```

## Commands

| Command | Purpose |
|---|---|
| `bun run start` | Start the app for Expo Go |
| `bun test` | Unit tests |
| `bun run typecheck` | TypeScript check |
| `bun run lint` | ESLint |

## Architecture

```
src/
├── app/          Screens and navigation (Expo Router); thin wrappers only
├── features/     Auth, trek and profile flows
├── components/   Shared interface parts and illustrations
├── state/        Zustand stores
├── services/     Firebase, API and demo implementations
├── domain/       Trek rules, validators and types; plain TypeScript, no React
└── core/         Theme, error handling, device features, configuration
```

- **Rules are separate from screens.** Everything in `domain/` runs and is tested without a phone.
- **Demo and real services are interchangeable.** Screens depend on interfaces, not on Firebase.
- **One failure stays small.** Major cards sit in their own error boundary, so a crash in one doesn't take down SOS.
- **Services return errors instead of throwing.** Device features go through wrappers with fallbacks.

## Security

- `.env.local` is ignored by git. `EXPO_PUBLIC_*` values are bundled into the app, so only public identifiers belong there.
- Database and storage keys live on the API and are never part of the app.
- Never commit keystores, service accounts or `.env` files.

## Contributing

1. Create a branch from `master`.
2. Add tests for new rules in `src/domain/`.
3. Run `bun test`, `bun run typecheck` and `bun run lint`.
4. Open a pull request that says what changed and how you checked it.

Commit only `bun.lockb` as the lockfile.

## Related

**RescueBeacon Console**, the web app for ward offices and rescue coordinators, is kept in a separate repository.

## Licence

Proprietary. All rights reserved.

# DonReach

**Know they've reached.** DonReach is a mobile location-sharing application for family and friends. It lets invited people share location with a circle, save places, receive arrival and departure alerts, and send SOS alerts.

DonReach follows a privacy-first model: users join only by invite, see which circles can see them, can pause sharing at any time, and are not tracked silently. The Android app is the primary target; the Expo project is also structured for iOS.

## Features

- Email sign-up, verification, login, password reset and session handling
- Circle creation, invite codes, membership management and role changes
- Live member locations on a map
- Sharing pause, timed sharing and sharing until turned off
- Foreground and optional background location tracking
- Saved places with configurable geofence radius
- Arrival, departure and circle join alerts
- SOS alerts with live location and resolution
- Push notifications through Expo Notifications
- Profile editing, privacy controls, notification settings and account deletion
- Shared, responsive NativeWind components and safe-area-aware screens

## Technology

### Mobile

- Expo SDK 58 and React Native
- Expo Router
- NativeWind and Tailwind CSS
- TypeScript
- React Native Maps
- Expo Location and Task Manager
- Expo Notifications
- Expo Secure Store
- Socket.IO client
- Plus Jakarta Sans
- EAS Build

### Server

- Node.js 22
- Express 5 using ECMAScript modules
- MongoDB Atlas and Mongoose
- Socket.IO
- JSON Web Tokens
- Zod validation
- bcrypt password hashing
- Resend email
- Vitest, MongoDB Memory Server and Supertest

## Repository structure

```text
DonTracker/
├── .devcontainer/             # Codespaces/dev container configuration
├── apps/
│   ├── mobile/
│   │   ├── app/               # Expo Router screens and route layouts
│   │   ├── assets/            # Icons, splash and notification assets
│   │   ├── src/
│   │   │   ├── components/    # Shared UI components
│   │   │   ├── hooks/         # Reusable mobile hooks
│   │   │   ├── services/      # API, auth and location integrations
│   │   │   ├── store/         # Application state
│   │   │   ├── tasks/         # Background location task
│   │   │   └── theme/         # Theme tokens
│   │   ├── app.config.js      # Dynamic Expo/EAS configuration
│   │   ├── eas.json           # Development, preview and production builds
│   │   └── package.json
│   └── server/
│       └── src/
│           ├── config/        # Database configuration
│           ├── controllers/   # Request handlers
│           ├── middlewares/   # Authentication and validation
│           ├── models/        # Mongoose models
│           ├── routes/        # API routes
│           ├── services/      # External integrations
│           ├── sockets/       # Socket.IO behavior
│           └── utils/         # Shared response utilities
├── docs/
│   └── PLAN.md                # Product and build plan
└── README.md
```

## Prerequisites

- Node.js 22
- npm 10 or newer
- MongoDB Atlas cluster
- Expo account and EAS CLI access for cloud builds
- Resend account and API key for email
- Google Maps API key for Android maps
- Firebase/Google Services credentials for Android push notifications
- Android Studio/emulator or a physical Android device for native testing

## Local setup

### 1. Install dependencies

From the repository root:

```bash
npm --prefix apps/server install
npm --prefix apps/mobile install
```

The mobile lockfile is intended to be used with npm 10. If dependencies change, regenerate it with npm 10:

```bash
cd apps/mobile
npx -y npm@10 install --package-lock-only
npx -y npm@10 ci
```

### 2. Configure the server

Copy the example environment file and fill in the values:

```bash
cp apps/server/.env.example apps/server/.env
```

| Variable | Description |
|---|---|
| `PORT` | Express port; defaults to `5000` |
| `TRUST_PROXY_HOPS` | Exact number of trusted reverse proxies; unset means direct connection |
| `CORS_ORIGINS` | Comma-separated exact browser origins allowed by HTTP and Socket.IO; native app requests need no origin entry |
| `MONGODB_URI` | MongoDB Atlas connection string |
| `MONGODB_DB_NAME` | MongoDB database name |
| `RESEND_API_KEY` | Resend API key used to send email |
| `JWT_SECRET` | Strong random secret used to sign JWTs |
| `RESEND_FROM_EMAIL` | Verified sender shown in email |

Never commit `.env`, MongoDB credentials, API keys or JWT secrets.

Set `TRUST_PROXY_HOPS` to the exact count of trusted reverse proxies in front of Express; leave it unset for a directly exposed server. `CORS_ORIGINS` accepts exact browser origins separated by commas (including scheme and port). Unlisted browser origins are denied by both HTTP and Socket.IO. Native clients without an `Origin` header remain supported.

Start the server:

```bash
cd apps/server
npm run dev
```

The health endpoint is:

```text
GET /api/v1/health
```

### 3. Configure the mobile app

Copy the example environment file:

```bash
cp apps/mobile/.env.example apps/mobile/.env
```

| Variable | Description |
|---|---|
| `EXPO_PUBLIC_API_URL` | Public server URL, including the API base where appropriate |
| `EXPO_PUBLIC_API_URL_PRODUCTION` | Production API URL |
| `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY` | Google Maps API key for Android |
| `GOOGLE_SERVICES_JSON` | Path or EAS-provided Google Services JSON for Firebase |

For local development, use a reachable server URL. A Codespaces forwarded port must remain running and publicly accessible to the phone or emulator.

Start Expo:

```bash
cd apps/mobile
npx expo start
```

For a clean tunnel start:

```bash
npx expo start --tunnel --clear
```

To start directly on Android:

```bash
npx expo run:android
```

## API overview

The server API is rooted at `/api/v1`. Main resource areas include:

- `/auth` - registration, verification, login and password recovery
- `/users/me` - profile, avatar, push token and account deletion
- `/circles` - circle creation, membership and sharing settings
- `/circles/:id/places` - saved places
- `/circles/:id/locations` - circle location reads
- `/locations` - location submissions
- `/alerts` - arrival, departure and join alerts
- `/sos` - SOS creation and resolution

All server responses use the shared response utilities. Authentication and circle membership are enforced on protected routes, and sharing/privacy rules are enforced server-side. Socket.IO location updates are restricted to circle rooms and only expose locations that the server permits.

## Location and sharing behavior

- Location updates are collected while the app is open and, where enabled, in the background.
- The foreground task sends updates approximately every 50 metres.
- HTTP is used for location submissions so background tasks can report reliably.
- Socket.IO provides live updates to open maps in a circle.
- Pausing sharing or reaching a timed-sharing expiry removes the user's marker.
- A user's SOS location may be shared with the SOS circle even when normal sharing is paused.
- A background task should run only when at least one circle is sharing or an SOS is active.
- Logout, expired authentication and pause/expiry paths stop tracking.

This behavior is privacy-sensitive; test permissions and sharing state on real devices before a release.

## Testing

Run the server tests:

```bash
cd apps/server
npm test
```

The integration suite covers core flows including authentication, circle permissions, sharing privacy, geofences, SOS and account deletion.

Check server syntax:

```bash
find apps/server/src -name '*.js' -print0 | xargs -0 -n1 node --check
```

Check the mobile export:

```bash
cd apps/mobile
npx expo export --platform android
```

For a clean local install, use:

```bash
cd apps/mobile
npx -y npm@10 ci
```

## EAS builds

EAS configuration is in `apps/mobile/eas.json`. The current profiles include development, internal preview APK and production.

Before building:

1. Authenticate with Expo:

   ```bash
   cd apps/mobile
   npx eas-cli login
   ```

2. Initialize or link the EAS project:

   ```bash
   npx eas-cli init
   ```

3. Configure the preview environment in Expo:
   - `EXPO_PUBLIC_API_URL`
   - `EXPO_PUBLIC_GOOGLE_MAPS_API_KEY`
   - `GOOGLE_SERVICES_JSON`

4. Build the preview Android APK:

   ```bash
   npx eas-cli build --profile preview --platform android
   ```

The preview profile produces an internal APK that does not require Expo's development server. The API server must still be reachable by the installed app.

EAS project metadata is configured in `apps/mobile/app.config.js`; the Android application package is `com.ayomidade.donreach`.

## Manual setup and release checks

- Create a MongoDB Atlas database and allow the server host to connect.
- Configure and verify the Resend sender domain/address.
- Configure Android Maps and Firebase credentials.
- Set the public API URL to a reachable HTTPS server.
- Generate and securely store an Android signing keystore through EAS.
- Test sign-up, email verification and password reset.
- Test sharing, pause, timed expiry, place alerts and SOS on two real Android devices.
- Test logout, background tracking stop, push-token removal and app restart behavior.
- Verify location, notification and background-location permissions.
- Review [docs/PLAN.md](/workspaces/DonTracker/docs/PLAN.md) before adding features.

No production store submission is included in this repository workflow.

## Security

- Do not commit `.env` files or credentials.
- Keep JWT, Resend, MongoDB and Maps/Firebase secrets in environment variables or EAS secrets.
- Do not log access tokens or password reset codes.
- Validate and authorize every location, circle, place, alert and SOS request.
- Review privacy behavior whenever location sharing or notification rules change.
- Keep the API and Socket.IO origin allowlist explicit, and set proxy trust to match the deployment path.
- Expo push tickets and delayed receipts remove unregistered device tokens; provider errors are logged without tokens or location payloads.

## Project plan

[docs/PLAN.md](/workspaces/DonTracker/docs/PLAN.md) contains the product requirements, user flows, architecture, API expectations and phased build plan. It is the source of truth for DonReach.

## License

See [apps/mobile/LICENSE](/workspaces/DonTracker/apps/mobile/LICENSE) for the repository license file.

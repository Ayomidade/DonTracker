# DonReach: Product and Build Plan

**Tagline:** Know they've reached.
**Type:** Mobile location sharing app for family and friends
**Platforms:** Android first, iOS ready
**Built in:** GitHub Codespaces

---

## 1. Product

### Principles

1. People join only by invite.
2. Everyone can see who can see them.
3. Anyone can pause sharing at any time.
4. No hidden tracking.

### MVP features

- Sign up, email verification, log in, password reset
- Create a circle and invite people with a code
- Live map of circle members
- Pause sharing, or share for a set time
- Place alerts (arrive and leave)
- SOS alert to the circle

### Version 2 (do not build yet)

Chat, trip history, driving reports.

---

## 2. Brand

| Role       | Name          | Hex       | Use                                    |
| ---------- | ------------- | --------- | -------------------------------------- |
| Primary    | Reach green   | `#0F5C4D` | Main actions, headers, icon background |
| Accent     | Arrival amber | `#FFB22E` | Highlights, icon pin                   |
| Danger     | SOS red       | `#C93338` | SOS and destructive actions only       |
| Background | Cream         | `#FAF7F0` | Screen background                      |
| Text       | Ink           | `#14211E` | Body text, and text on amber           |

- **Promise:** peace of mind without spying
- **Personality:** warm, honest, calm, a little Naija
- **Icon:** amber map pin with a green home inside, landing on an amber ring, on green
- **Font:** Plus Jakarta Sans (bold headings 24 to 28, medium buttons 16, regular body 16, nothing below 12)
- **Note:** the palette is close to Chowdeck's, so keep the pin and home shape consistent everywhere

### Voice

Plain English, with light Pidgin only in friendly moments.

- Arrival: "Tobi don reach home."
- Empty circle: "E quiet here. Invite your people."
- SOS and errors: plain English, no jokes.

### Icon exports

1024x1024 store icon, Android adaptive icon (foreground and background), single colour notification icon, splash mark.

---

## 3. UI rules (every screen)

- Responsive from small phones to tablets
- Respect safe areas with `react-native-safe-area-context`; add each inset once
- Map runs edge to edge; controls and text stay clear of system bars
- 8 point spacing, 20px side padding, 14px corners
- Touch targets at least 48px
- Buttons show a spinner and block double taps
- Forms stay visible above the keyboard
- Every data screen has loading, empty, error and offline states

---

## 4. Screens

### Start and setup

| Screen             | Contents                                                 | States                     |
| ------------------ | -------------------------------------------------------- | -------------------------- |
| Splash             | Icon, name, session check                                | No network                 |
| Onboarding         | See your people, you control sharing, SOS; Skip and Next | Shown once                 |
| Sign up            | Name, email, password, optional phone                    | Field errors, email in use |
| Verify email       | 6 digit code, resend timer                               | Wrong or expired code      |
| Log in             | Email, password, forgot link                             | Wrong details, unverified  |
| Forgot password    | Email, code, new password                                | Wrong code, weak password  |
| Location explainer | Reason, then system prompt                               | Denied: open Settings      |
| Create or join     | Create circle or enter code                              | Invalid or expired code    |
| Circle created     | Code, Copy, Share, Continue                              | Copied                     |

Ask for "while using the app" first. Ask for "always" only when the user turns on background sharing.

### Main tabs: Map, Circle, Alerts, Profile

**Map**

- Member avatars, circle switcher, recenter button
- Draggable bottom sheet: members, last seen, battery
- SOS button above the sheet, away from the tab bar
- States: loading, location off, offline, alone in circle

**Member details (sheet)**

- Name, photo, place, last updated, battery, Directions, Call
- States: sharing paused, location out of date, no phone number

**Sharing controls (sheet)**

- On or off per circle
- 15 minutes, 1 hour, 8 hours, or until turned off
- Show "Your circle can't see you" when paused

**SOS**

- Hold 3 seconds, then 5 second cancel countdown
- Sends live location even if sharing was paused, and says so
- "I'm safe" ends it
- States: sending, sent, failed (retry and call a contact)
- State clearly that it does not contact police or emergency services

| Screen            | Contents                             | States                          |
| ----------------- | ------------------------------------ | ------------------------------- |
| Circle            | Members, roles, Invite, saved places | Only you                        |
| Invite            | Code, Copy, Share, expiry, new code  | Expired                         |
| Manage member     | Remove, make admin, leave            | Confirm; last admin hands over  |
| Saved places      | Home, school, work                   | Empty                           |
| Add or edit place | Search or pin, name, radius, alerts  | Search failed, delete confirm   |
| Alerts            | SOS, arrivals, departures, joins     | Empty, loading, offline, unread |
| Alert details     | Who, what, when, map pin             | Active or resolved SOS          |
| Profile           | Photo, name, settings, log out       | Upload failed                   |
| Edit profile      | Name, phone, photo, password         | Field errors                    |
| Notifications     | Place and join toggles               | Phone notifications off         |
| Privacy           | Who sees you, pause all, permissions | Location denied                 |
| Delete account    | What is deleted, password confirm    | Only admin of a circle          |

Members can see which place alerts apply to them. SOS cannot be muted inside the app, though phone settings can still silence it.

---

## 5. Architecture

### Stack

- **Mobile:** Expo (React Native), Expo Router, NativeWind, MapLibre React Native, expo-location, expo-task-manager, expo-notifications
- **Server:** Node, Express (ESM), MongoDB Atlas, Mongoose, Socket.IO, JWT
- **Services:** Resend (email), Expo Push. Avatars use a public HTTPS image URL for the MVP; direct upload needs a configured image-hosting account and is deferred.

### Location flow

1. Phone reads location (on movement of about 50 metres).
2. Phone sends it over HTTP, which suits background tasks better than a socket.
3. Server saves the last location and checks saved places.
4. Socket.IO updates open maps in the circle.
5. Push notifications reach closed apps.

Sharing rules are enforced **on the server**. A paused user's location is never sent to the circle, except during their own SOS. For place checks, ignore poor accuracy readings and add a small exit buffer to stop repeated alerts.

### Models

| Model        | Key fields                                                                              |
| ------------ | --------------------------------------------------------------------------------------- |
| User         | name, email, phone, passwordHash, avatar, isVerified, pushTokens                        |
| Circle       | name, inviteCode, inviteExpiresAt, members (user, role, sharing enabled, sharing until) |
| Place        | circle, name, GeoJSON point, radius, alert settings                                     |
| LastLocation | user (unique), point, accuracy, battery, recordedAt                                     |
| Alert        | circle, user, type, place, status, expiresAt (30 days)                                  |
| Otp          | email, codeHash, purpose, expiresAt                                                     |

### API (`/api/v1`)

| Method and path                                                   | Purpose                                             |
| ----------------------------------------------------------------- | --------------------------------------------------- |
| POST `/auth/register`, `/auth/verify`, `/auth/login`              | Account access                                      |
| POST `/auth/forgot-password`, `/auth/reset-password`              | Recovery                                            |
| GET, PATCH, DELETE `/users/me`                                    | Profile and deletion                                |
| PATCH `/users/me`, POST/DELETE `/users/me/push-token`             | Profile (including HTTPS avatar URL) and push token |
| GET, POST `/circles`                                              | List and create                                     |
| POST `/circles/join`, `/circles/:id/invite`, `/circles/:id/leave` | Membership                                          |
| PATCH, DELETE `/circles/:id/members/:userId`                      | Roles and removal                                   |
| PATCH `/circles/:id/sharing`                                      | Own sharing setting                                 |
| GET, POST `/circles/:id/places`                                   | Saved places                                        |
| PATCH, DELETE `/places/:id`                                       | Edit a place                                        |
| POST `/locations`                                                 | Send my location                                    |
| GET `/circles/:id/locations`                                      | Circle locations                                    |
| POST `/sos`, PATCH `/sos/:id/resolve`                             | SOS                                                 |
| GET `/alerts`                                                     | Alert list                                          |

### Backend rules

- Every response goes through the shared response utils (copy your existing ones into `utils/`)
- Check circle membership on every circle, place and location request
- Rate limit auth, code and invite routes
- Hash passwords and codes; keep secrets in Codespaces secrets or an ignored `.env`

### Folder structure

```
donreach/
├── .devcontainer/
│   └── devcontainer.json
├── apps/
│   ├── mobile/
│   │   ├── app/            # (auth), (setup), (tabs)
│   │   └── src/            # components, hooks, services, store, theme
│   └── server/
│       └── src/            # config, controllers, middlewares, models,
│                           # routes, services, sockets, utils
├── docs/
│   └── PLAN.md
└── .gitignore
```

---

## 6. Codespaces setup

`.devcontainer/devcontainer.json`:

```json
{
  "name": "DonReach",
  "image": "mcr.microsoft.com/devcontainers/javascript-node:22",
  "forwardPorts": [5000, 8081],
  "customizations": {
    "vscode": {
      "extensions": [
        "dbaeumer.vscode-eslint",
        "esbenp.prettier-vscode",
        "bradlc.vscode-tailwindcss"
      ]
    }
  }
}
```

- Start the app with `npx expo start --tunnel` and open it in Expo Go.
- A phone cannot reach `localhost` in Codespaces. Make port 5000 public while testing and use its forwarded URL as the API URL.
- Make the port private again when you finish.
- Use EAS Build for development builds.

### Platform warnings

- Background location needs a development build, not Expo Go.
- A development build with background tracking on a real iPhone needs a paid Apple Developer account (about $99 a year).
- Maps use MapLibre with OpenFreeMap Liberty tiles and visible attribution.
- Some Android phones kill background apps to save battery, so always show "last updated".

---

## 7. Roadmap

| Phase                  | Build                                                          | Done when                              |
| ---------------------- | -------------------------------------------------------------- | -------------------------------------- |
| 0. Setup               | Repo, devcontainer, app and server skeletons, Atlas            | App opens on your phone                |
| 1. Design system       | Theme, font, components, safe areas, icon, splash              | Looks right on small and large screens |
| 2. Auth                | Register, verify, login, reset                                 | A real user stays logged in            |
| 3. Circles             | Create, join, invite, roles, leave                             | Two phones join one circle             |
| 4. Live map            | Permissions, updates, sockets, pause                           | Phones see each other move             |
| 5. Background          | Development build, background task, battery tuning             | Updates continue in background         |
| 6. Places and alerts   | Places, geofence, push, Alerts tab                             | Arrival notification lands             |
| 7. SOS                 | Hold, countdown, emergency sharing                             | Circle is alerted and sees it resolved |
| 8. Profile and privacy | Settings, permissions, deletion                                | All screens work                       |
| 9. Testing             | Weak network, denied permissions, battery savers, screen sizes | No major bugs                          |
| 10. Release            | Privacy policy, listing, production build                      | Testers can install                    |

For each phase, build the API first, then the screens, and commit when the "done" check passes.

---

## 8. Release checklist

- [ ] Check the DonReach name (a company called donReach already exists), trademarks, domain and handles
- [ ] Privacy policy that covers location data, in line with the Nigeria Data Protection Act
- [ ] In-app account deletion
- [ ] Google Play developer account ($25 one time) and background location declaration
- [ ] Check current Play testing requirements for new personal accounts
- [ ] Store screenshots and description

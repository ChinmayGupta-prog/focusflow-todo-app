# Focusflow To-Do

An Android to-do app built with React Native CLI and TypeScript. The Express API stores accounts and tasks in MongoDB. Passwords are hashed with bcrypt and task routes require a JWT. Every task query is restricted to its owner.

## Features

- Register, sign in, restore a session, and sign out
- Create tasks with title, description, scheduled date and time, deadline, and priority
- Mark tasks complete or open again, delete tasks, and pull to refresh
- Filter All, Today, Upcoming, or Done; sort by smart score, deadline, or priority
- See progress and overdue status

## Requirements

- Node.js 22.11 or newer
- Android Studio, Android SDK, and a running emulator or connected device ([React Native setup](https://reactnative.dev/docs/set-up-your-environment))
- MongoDB locally, or Docker for the included Compose file

## Run locally

1. Start MongoDB: `docker compose up -d mongo` from this directory, or start a local MongoDB server on port 27017.
2. Copy `server/.env.example` to `server/.env`. Replace `JWT_SECRET` with a long random value. Set `MONGODB_URI` if needed.
3. Run `cd server`, `npm install`, then `npm run dev`. The API listens on port 4000.
4. In another terminal, run `cd TodoMobile`, `npm install`, then `npm start`.
5. In another terminal in `TodoMobile`, run `npm run android` with an Android emulator running.

On Windows, if the CLI cannot find `gradlew.bat` or OneDrive locks generated build files, run this from `TodoMobile/android` in PowerShell instead:

```powershell
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
.\gradlew.bat app:installDebug -PreactNativeDevServerPort=8081 -PreactNativeArchitectures=x86_64 --max-workers=2 -I local-build-output.init.gradle
& "$env:ANDROID_HOME\platform-tools\adb.exe" reverse tcp:8081 tcp:8081
& "$env:ANDROID_HOME\platform-tools\adb.exe" shell am start -n com.todomobile/.MainActivity
```

The app remains installed after the build. For later launches, start MongoDB, the API, and Metro, then tap **focusflow** on the emulator.

The app's API address is in [`TodoMobile/src/api.ts`](TodoMobile/src/api.ts). `10.0.2.2` reaches the host computer from the standard Android emulator. For a physical phone, change it to the computer's LAN IP and keep the phone and computer on the same network. Local development uses HTTP; use HTTPS and secure token storage before production deployment.

## Checks

From `TodoMobile`, run `npx tsc --noEmit` and `npm run lint`. From `server`, run `npm test` for API integration tests. The integration test uses an ephemeral MongoDB instance and may download its binary on first run.

## API routes

| Method | Route | Description |
| --- | --- | --- |
| POST | `/auth/register` | Create an account |
| POST | `/auth/login` | Sign in |
| GET | `/auth/me` | Validate a saved session |
| GET | `/tasks` | List the current user's tasks |
| POST | `/tasks` | Create a task |
| PATCH | `/tasks/:id` | Update completion status |
| DELETE | `/tasks/:id` | Delete a task |

Authenticated routes require `Authorization: Bearer <token>`. Task timestamps use ISO 8601 strings.

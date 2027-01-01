# Building and releasing Free-Flow

GitHub holds the code and starts the work, Supabase runs the backend, and EAS builds and submits the apps.

| Workflow | Starts | Does |
| --- | --- | --- |
| CI | Every push and pull request | Types, lint, tests, Expo configuration, app bundles, Edge Functions, database privacy tests |
| Deploy backend | By hand | Applies migrations and publishes the AI functions to Supabase |
| Android build / iOS build | By hand | Starts an EAS build for the chosen profile |
| Android to our phones | A change to `docs/CHANGELOG.md` on the work branch | Builds the preview APK on GitHub, without using Expo's monthly allowance, and puts it on Expo with an install page |
| iOS to TestFlight | Only when someone starts it | Builds the iPhone app on a GitHub Mac, also without that allowance, and sends it to TestFlight |
| Production release | By hand, from `main` | Runs CI, builds both apps and submits them to the stores |

GitHub shows the "Run workflow" button only for workflows that exist on the default branch.

## 1. Supabase

Use separate Supabase projects for development and production, so testing never touches real relationships.

In GitHub, open **Settings → Environments** and create `development`, `preview` and `production`. Add a required reviewer to `production` if you want to approve each release (on private repositories this depends on your GitHub plan). Give each environment these secrets:

| Secret | Where to find it |
| --- | --- |
| `SUPABASE_PROJECT_REF` | The ID in your project URL: `https://<this part>.supabase.co` |
| `SUPABASE_DB_PASSWORD` | Chosen when you created the project; reset it under **Database → Settings** |
| `SUPABASE_ACCESS_TOKEN` | supabase.com → **Account → Access Tokens** |

Run **Deploy backend**. It starts as a dry run that only lists the changes; run it again with "Only show…" switched off to apply them. Use an empty project: existing tables with the same names make the migration fail.

Then finish the dashboard steps in the [README](../README.md#1-database-and-ai-functions): the Anthropic key and the email templates.

## 2. Expo and EAS

1. Create an account at expo.dev and run:

   ```bash
   npx eas-cli@latest login
   ```
   ```bash
   npx eas-cli@latest init
   ```

2. Copy the project ID it shows into `app.json`, at `expo.extra.eas.projectId`, and commit it. It is not a secret. Without the terminal: create the project on expo.dev with the slug `freeflow` and copy its ID. If the project belongs to an organisation, also add `"owner": "organisation-name"`.
3. The Supabase URL and publishable key are already in `eas.json`, under `build.base.env`, and every profile uses them. Both are public by design. Once the app has real users, create a second Supabase project for testing and set its two values in the `env` of the `development` and `preview` profiles, so testing stays away from real data.
4. On expo.dev, create an access token under **Account settings → Access tokens**. In GitHub, add it as the repository secret `EXPO_TOKEN` (**Settings → Secrets and variables → Actions**).

### App identity

`app.config.ts` gives each environment its own name and identifier, so all three can be installed on one phone:

| Profile | Name | Android and iOS identifier |
| --- | --- | --- |
| development | Free-Flow Dev | `com.ffnr.app.dev` |
| preview | Free-Flow | `com.ffnr.app.preview` |
| production | Free-Flow | `com.ffnr.app` |

The production identifier matches the bundle ID registered with Apple. **It can't be changed after the first store release.**

## 3. Signing credentials

EAS creates and stores signing credentials. The **first** build for each platform and profile has to be interactive, because GitHub Actions can't answer questions or sign in to Apple:

```bash
npx eas-cli@latest build --platform android --profile preview
```
```bash
npx eas-cli@latest build --platform ios --profile preview
```

Repeat for each profile you plan to use. After that, GitHub Actions can run them. Development and preview builds for iPhone only install on devices you have registered:

```bash
npx eas-cli@latest device:create
```

### Using the Apple certificate and profile you already have

You can give EAS your existing distribution certificate and App Store provisioning profile for `com.ffnr.app`, instead of having it create new ones:

1. Export the **distribution** certificate from Keychain Access as a `.p12` file with a password. It must include the private key.
2. Download the **App Store** provisioning profile for `com.ffnr.app` (`.mobileprovision`). It must have been made with that same certificate.
3. Run the command below, choose iOS → production, and upload both when asked:

   ```bash
   npx eas-cli@latest credentials
   ```

Never commit these files or paste their passwords anywhere else. If you no longer have the `.p12` with its private key, let EAS create a new certificate; that does not affect the bundle ID.

A provisioning profile belongs to one bundle ID, so it covers production only. For the development and preview apps (`com.ffnr.app.dev` and `com.ffnr.app.preview`), let EAS register the identifiers and create the profiles during the first build. A separate development certificate is not needed: EAS signs those builds with the distribution certificate.

## 4. Apple

You need an Apple Developer Program membership (paid, yearly).

1. In App Store Connect, create an app with the bundle ID `com.ffnr.app`, unless it is already there.
2. Copy its **Apple ID** (a number, under App Information) into `eas.json`:

   ```json
   "ios": { "ascAppId": "1234567890" }
   ```

3. Let EAS create and store an App Store Connect API key, so submissions need no Apple password. Choose iOS → production → App Store Connect API Key:

   ```bash
   npx eas-cli@latest credentials
   ```

Submitted builds appear in TestFlight. Sending one to App Review stays a manual step in App Store Connect.

## 5. Google Play

You need a Google Play Developer account (one-time fee).

1. In Play Console, create the app **Free-Flow**.
2. Upload the first production `.aab` by hand to the internal testing track. Google requires this once before its API accepts uploads. Build it with:

   ```bash
   npx eas-cli@latest build --platform android --profile production
   ```

3. Create a Google service account with access to the app, following [Expo's guide](https://github.com/expo/fyi/blob/main/creating-google-service-account.md). Upload its JSON key to EAS with `npx eas-cli@latest credentials` (Android → production → Google Service Account). Never commit the file.

Releases arrive as a draft on the internal testing track. To change that, edit `track` and `releaseStatus` in `eas.json`.

## 6. Building

**From GitHub:** Actions → **Android build** or **iOS build** → Run workflow → choose a profile. The job ends once EAS has accepted the build; follow it on expo.dev.

**From a terminal:**

```bash
npx eas-cli@latest build --platform all --profile preview
```

| Profile | Result |
| --- | --- |
| `development` | Development client for testing with `npm start` |
| `development-simulator` | The same, for the iOS simulator |
| `preview` | Installable app for testers. The Android APK uses a public test signature, so never publish it |
| `production` | Store builds (AAB and IPA) with an automatically increasing build number |

## 7. Releasing

1. Raise `version` in `app.json` and merge to `main`.
2. Deploy backend changes to `production` first.
3. Actions → **Production release** → Run workflow.

Or from a terminal:

```bash
npx eas-cli@latest build --platform all --profile production --auto-submit
```

Before the first review, both stores also ask for a privacy policy URL, screenshots and data-safety answers. Declare that the app collects personal messages, and photos and financial information, and that AI features send text and receipt photos to Anthropic. In-app account deletion, which both stores require, is under Account; Google Play also asks for a web page where people can request it.

## Before the app is public

Choosing a PIN is easy while testing. Put its protection back first:

1. Close the shortcut in the database: `revoke execute on function public.choose_pin(text) from authenticated;`
2. Set `easyPin` in `src/features/account/proof.tsx` to `false`. A new PIN then takes a code from an email or the password again, also for the kids' space.

## App permissions

Free-Flow asks for the camera when someone first scans a receipt. Choosing a photo uses the phone's own picker. It asks for the microphone at the first voice note, to ring when someone sets the first timer or alarm, and to send notifications when someone switches on reminders. Reminders are scheduled on the phone, so there is no push key to set up. Google Play asks to declare `USE_EXACT_ALARM` as an alarm feature. On Android it can also switch Do Not Disturb, once someone allowed that on the phone's own page (`ACCESS_NOTIFICATION_POLICY`). It asks for the location when someone wants to know how long it takes to get to an appointment, only while the app is open. It stays on the phone; the phone's own maps (Apple's or Google's) look the address up, so name that in the privacy policy. It uses no contacts. Android cloud backup is switched off so sign-in data stays on the phone.

## Telling phones about a new version

Every build notes when it was made. When a newer one can be installed, write it down in the live database, and phones with something older offer it on Home (`src/features/update`). Do this only once the build is really available: for iPhone after TestFlight has finished processing it.

```sql
insert into app_releases (app, made_at, link, news)
values ('ios-production', '<when the build was started>', 'itms-beta://beta.itunes.apple.com/v1/app/6851235717', 'What is new, in a line')
on conflict (app) do update set made_at = excluded.made_at, link = excluded.link, news = excluded.news;
```

For Android it is `android-preview`, with the install page of the build as the link. Builds from before this existed don't look.

## Nudges

What one does reaches the other's phone: a trigger on each table writes a row in `nudges`, `pg_net` hands its id to the function `push`, and that sends it through Expo to Google or Apple. Without the steps below everything still works, but messages only come up while the app is open.

1. Supabase: deploy `push` (no login needed) and put its address in the vault: `select vault.create_secret('https://<project>.supabase.co/functions/v1/push', 'push_url');`
2. Android: in a Firebase project, add an Android app `com.ffnr.app.preview` and save its `google-services.json` as the GitHub secret `GOOGLE_SERVICES_JSON` (the whole text). Then, under Project settings, Service accounts, generate a private key and upload that file on expo.dev: the project, Credentials, Android, `com.ffnr.app.preview`, FCM V1 service account key. The store version, `com.ffnr.app`, needs the same later. The file is written while building, and must not be in `.gitignore`: EAS would leave it out.
3. iPhone: on expo.dev, the project, Credentials, iOS, `com.ffnr.app`, add a push key (one key works for all apps of the team). Then set the GitHub variable `APPLE_PUSH` to `1`: the next build switches the capability on at Apple and renews the profile.

## Parked: The Lantern Isles

Fern Island is finished but nobody sees it: the Adventure tab under Games only shows if `EXPO_PUBLIC_ISLES` is `1` in a build. When it goes live, set `islesLive` in `src/features/games/cells.tsx` to `true`.

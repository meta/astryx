# {{displayName}}

An Astryx React Native app, created by `astryx-react-native create` (template `chat`): the Chat showcase
from the doc app — a conversation list with search and filters, a thread with the library's chat bubbles, reactions in the context menu, timestamps on a leftward drag, swipe a bubble to reply, a keyboard-docked composer, a details page and a New message sheet — on the Astryx router, with the platform's app root around it. Its screens use the
package's public API only; read them as a worked example of `ChatLayout`, `ChatMessageList`, `ChatComposer`, `Tokenizer`, `ContextMenu`.

## Run

```sh
{{pmInstall}}
{{pmExec}} astryx-react-native run ios       # build and launch on the iOS Simulator (macOS): checks the shell and the machine, installs the gems
                                       # (vendor/bundle) and the pods when needed, starts Metro, then builds; `--simulator "<name>"`, `--dry-run`
{{pmExec}} astryx-react-native run android   # the same for an Android emulator (`--emulator <avd>`) or device
{{pmExec}} astryx-react-native shell   # writes ios/ and android/ from package.json (both done once by create)
{{pmRun}} ios                          # the React Native CLI alone: build and run on the iOS Simulator (installs the pods the first time, through the Gemfile + Gemfile.lock — Ruby 3.1 or newer (Homebrew `brew install ruby` or rbenv) with Bundler; or `pod install` in ios/ yourself)
{{pmRun}} android                      # the React Native CLI alone: build and run on an Android emulator or device
{{pmRun}} start                        # the dev server alone
{{pmRun}} test                         # Jest: the app renders (__tests__/App.test.tsx)
{{pmRun}} check                        # TypeScript, and the shells match package.json
```

The app depends on `@astryxdesign/react-native` the way you installed it: a tarball by path, a published version, or — from a pack published under another name — an alias (`npm:<that name>@…`) to it, following its `next` tag when you installed by the tag, with its scope routed in `.npmrc`.

Gemfile.lock pins CocoaPods and its gems (Bundler installs them under vendor/bundle, inside the app); an older Bundler than the lock's `BUNDLED WITH` installs that Bundler version first, which needs the network once. Refresh the lock only when you change the Gemfile (`bundle lock`).

`ios/` and `android/` are generated from the `astryx.shell` block of `package.json` and are not committed: after
changing that block (the display name, version, build number, bundle identifier) or `assets/icon.png`, run `{{pmRun}} shell` again. The bundle identifier and application id start as `{{appId}}`:
set yours there before a store or device build. After the first `pod install`, `{{pmExec}} astryx-react-native shell
--save-lock` keeps `shell/ios/Podfile.lock`, the one lock that is committed.

## Preview in the host app

Start the dev server on your local address (`{{pmRun}} start -- --host <your address>`), then in the host app open
**Apps → Scan → Enter Address** and type the bundle URL (`http://<your address>:8081/index.bundle?platform=ios`, or just
`<your address>:8081`) and the module name `{{shellName}}`. Preview runs this project's JavaScript from your dev server
inside the host app; nothing is uploaded.

## Files

| file                                       | what                                                                                                                                                                                                                                |
| ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `index.js`                                 | registers `{{shellName}}` with `AstryxAppRoot` around `App`                                                                                                                                                                         |
| `App.tsx`                                  | `NavigationRoot` around the Chat app                                                                                                                                                                                                |
| `src/showcase/apps/chat/`                  | the Chat app: `index.tsx` (its navigators) and its screens, sample data and strings; `_standins/` holds pieces built in the app where the package has none yet                                                                      |
| `src/nav/index.ts`, `src/showcase/`        | the router names the screens import, and the shared helpers the app uses                                                                                                                                                            |
| `__tests__/App.test.tsx`, `jest.config.js` | the Jest smoke test (React Native's preset plus the package's test setup: native modules absent, the navigators' stand-ins installed, reset once per file; move `jest-setup` to `setupFilesAfterEnv` for a reset before every test) |
| `package.json`                             | dependencies, scripts and the `astryx` block (capabilities and the shell manifest)                                                                                                                                                  |
| `assets/icon.png`                          | the app icon, one opaque 1024×1024 PNG (`astryx.shell.icon`; a neutral placeholder to replace with yours): the shell generator derives the iOS icon set and the Android launcher icons from it                                      |
| `shell/`                                   | what the shell generator copies into the native projects beyond the icon, once there is any: `ios/Podfile.lock` after the first `pod install`                                                                                       |

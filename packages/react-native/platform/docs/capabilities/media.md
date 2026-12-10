# The `media` capability

Exploration-only, private, source-only. It is not a release, is never published, and is not Astryx native support.

AstryxAudio (playback with the Now Playing card and remote commands; volume, mute and loop from version 3) and NativeVideoView (with picture in picture). Part of `@astryxdesign/react-native` (native capabilities opted in per app).

## Use

- JavaScript: `import … from '@astryxdesign/react-native/media'` (its types are also on the root entry). Every capability's JavaScript ships; without the native code its objects and views answer `not-linked`.
- Opt the native code in — Expo: list `"media"` in the config plugin's `capabilities`; without Expo: `astryx_capabilities(%w[media])` in the Podfile (subspec `AstryxPlatform/Media`; with React Native's Swift Package Manager integration, product `AstryxPlatform-Media` through `platform/plugin/swiftpm.js`) and `media` in `astryxCapabilities` (android/gradle.properties).
- Native sources: `ios/media/`, `android/src/media/`; specs: `src/specs/media/`; host declarations: `declarations/media.json`. Privacy manifest: its native code calls no required-reason API, so the capability ships no `PrivacyInfo.xcprivacy` and its declaration's `ios.privacy.accessedApiTypes` is `[]` (README "Privacy manifest"; `npm run platform:check:privacy` holds it to the sources).

Host declarations and the footprint row: the package README's "Host declarations" and "One package, opt-in capabilities" tables (generated from `declarations/`).

Behaviour, options and evidence: the core README's "Media playback (`media`): audio (`AstryxAudio`, iOS and Android)".

## Queue and Now Playing (contract feature `AstryxAudio.queue`)

```ts
const opened = AstryxAudio.open(
  {
    items: [
      {uri: a, title: 'One'},
      {uri: b, title: 'Two'},
    ],
  },
  {repeatMode: 'all'},
);
if (opened.ok) {
  opened.player.play();
  opened.player.next(); // previous(): back to the start when more than 3 s in, else the previous item
  opened.player.setNowPlaying({title: 'Live now', artworkUri}); // the lock screen updates in place
}
```

- One player plays through its items in order: an item that ends moves to the next, and after the last stops (`repeatMode: 'off'`), goes back to the first (`all`), or `one` repeats the current item (`isLooping`). `setQueue`, `skipTo`, `next`, `previous`, `setRepeatMode` and `setNowPlaying` work while it plays; the state carries `index`, `queueLength` and `repeatMode`.
- Lock screen and background controls: iOS shows the item's words, artwork, elapsed time and queue position on the Now Playing card and takes play, pause, scrubbing, rate and either ±skip or previous / next (`remoteControls`: `seek`, `track`, or `auto` = track buttons when the queue has more than one item) from the lock screen, Control Center, headphones and CarPlay. Android's player is one Media3 playlist: the media session and its media-style notification follow it (previous / next whenever there is another item), and the foreground service runs only while a background player plays (the platform requires one for background playback) and only when the host declares it.
- A binary without the feature plays a one-item queue as a plain source and answers `unsupported` for a longer queue and for the queue methods.
- Evidence: builds compile it; JS tests (`queue.test.ts`); the lock-screen card and notification are device evidence, not yet on record.

## Audio mode, interruptions and the output (contract feature `AstryxAudio.audio-mode`)

```ts
import {AstryxAudio} from '@astryxdesign/react-native/media';

await AstryxAudio.setAudioMode({interruptionMode: 'duckOthers'}); // other apps play on, quieter
const stop = AstryxAudio.subscribeSession(event => {
  if (event.type === 'route' && event.reason === 'device-unavailable')
    showPausedBanner(event.output);
});
const output = await AstryxAudio.getOutput(); // {ok: true, output: {kind: 'bluetooth', name: 'AirPods Pro'}}
```

| `AudioMode` field       | Default    | iOS (AVAudioSession)                                                       | Android                                                                                                                                       |
| ----------------------- | ---------- | -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `interruptionMode`      | `doNotMix` | no option / `duckOthers` / `mixWithOthers` on the category                 | ExoPlayer's own focus (AUDIOFOCUS_GAIN) / the module holds AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK while a player wants to play / no focus request |
| `playsInSilentMode`     | `true`     | playback; false: solo-ambient (`doNotMix`) or ambient (mixes, cannot duck) | nothing to set                                                                                                                                |
| `allowsRecording`       | `false`    | play-and-record (Bluetooth A2DP output allowed)                            | nothing to set                                                                                                                                |
| `routesThroughEarpiece` | `false`    | play-and-record without default-to-speaker                                 | voice-communication attributes: the device's call routing (the earpiece with nothing plugged in)                                              |

- One policy per app, set by the app itself (a Preview project's `setAudioMode` answers `not-allowed`): the last `setAudioMode` wins and applies at once (iOS: the session; Android: this runtime's open players) and to every player opened after. A recording takes the session while it records and puts the policy back.
- `subscribeSession` events: `interruption` (`began`, `ended` with `shouldResume`), `route` (`device-available`, `device-unavailable`, `other`, with the output now) and, on iOS, `media-services-reset` (every player is rebuilt from its open request, paused where it was). Players opened with `resumesAfterInterruption: false` stay paused after an interruption instead of resuming.
- A binary without the feature answers `unsupported` and delivers no session events; players there always resume after an interruption the system allows.
- Evidence: the iOS and Android builds compile it; JVM tests cover the Android rules (`AudioModeTest`); ducking, routing and interruptions themselves are device evidence, not yet on record.

Android verification: no emulator or device run on record; JVM suites cover `AstryxAudio` (BackgroundPlayback, MediaControls, NowPlayingCandidates, PlayerTable) and `AstryxVideoView` (VideoViewTwoHosts) — the package README's "Android verification" table.

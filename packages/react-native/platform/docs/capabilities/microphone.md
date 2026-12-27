# The `microphone` capability

Lab code: not Astryx native support or device qualification.

AstryxAudioRecorder: the microphone recorded to an AAC file (`.m4a`) with a live level meter, pause and resume, and the
microphone permission's host entries. Part of `@astryxdesign/react-native` (native capabilities opted in per app).

## Use

- JavaScript: `import {AstryxAudioRecorder} from '@astryxdesign/react-native/microphone'` (its types are also on the root
  entry). Without the native code every call answers `not-linked`.
- Opt the native code in — Expo: list `"microphone"` in the config plugin's `capabilities` (it writes iOS
  `NSMicrophoneUsageDescription`, overridable with `permissions.microphone`, and Android `RECORD_AUDIO`); the app shell
  generator does the same from the `astryx` block; without either: `astryx_capabilities(%w[microphone])` in the Podfile
  (subspec `AstryxPlatform/Microphone`; with React Native's Swift Package Manager integration, product
  `AstryxPlatform-Microphone`) and `microphone` in `astryxCapabilities` (android/gradle.properties), then declare both
  permission entries by hand. An app that does not list `microphone` carries neither entry. Listed beside `camera`, it
  also turns the camera's video sound on (as the camera option `camera.videoAudio` does).
- Native sources: `ios/microphone/`, `android/src/microphone/`; spec: `src/specs/microphone/`; host declarations:
  `declarations/microphone.json`. Privacy manifest: its native code calls no required-reason API (the file's size is read
  through the URL's resource value), so the capability ships no `PrivacyInfo.xcprivacy`.
- Background: no background recording in revision 1 (no background-audio mode or microphone foreground service is asked
  for); leaving the app finishes the file and keeps it (`stopped`, reason `background`).
- Namespaced runtimes: the module is served and self-gated; a project's permission read and `start` answer `not-allowed`.
- Tests: `/testing`'s `mockAudioRecorder()` / `mockMicrophoneCapability()` over a fake whose permission
  (`scriptMicrophonePermission`), levels (`emitRecordingLevels`), state changes (`emitRecordingState`) and failures
  (`scriptAudioRecorderFailure`) are scripted, with `audioRecordings()` to read what it saw; `describeMicrophoneContract`.

## Presets and formats

```ts
await AstryxAudioRecorder.start({preset: 'voice'}); // 16 kHz mono 24 kbit/s AAC
await AstryxAudioRecorder.start({preset: 'high', format: 'wav'}); // 44.1 kHz stereo 16-bit PCM, .wav
```

| `preset` | Rate      | Channels | AAC bit rate |
| -------- | --------- | -------- | ------------ |
| (none)   | 44.1 kHz  | 1        | 64 kbit/s    |
| `high`   | 44.1 kHz  | 2        | 128 kbit/s   |
| `low`    | 22.05 kHz | 1        | 32 kbit/s    |
| `voice`  | 16 kHz    | 1        | 24 kbit/s    |

A field given beside a preset wins over it. `format: 'wav'` (contract feature `AstryxAudioRecorder.wav`) writes 16-bit
little-endian linear PCM into `recording-<id>.wav` (`audio/wav`; about 5 MB a minute at 44.1 kHz mono), no bit rate:
iOS through the same AVAudioEngine tap into an AVAudioFile in WAVE, Android with AudioRecord on its own thread (MediaRecorder
has no PCM output) writing after a RIFF header filled in when it stops. Levels, pause and resume, interruptions and the
background finish work as for AAC. A binary without the feature answers `unsupported`. Evidence: builds compile it; JVM
tests hold the Android rules and the header (`RecorderRulesTest`); a recording on a device is not yet on record.

Behaviour, options and evidence: the package README's "`AstryxAudioRecorder`".

Verification: iOS hosted XCTests (`ios/microphone/tests/hosted`: AAC written and read back, pause and resume, cancel,
the meter); Android JVM tests (`RecorderRulesTest`). Device and emulator rows: see the CHANGELOG entry.

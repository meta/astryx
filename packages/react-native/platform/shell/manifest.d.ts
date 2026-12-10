// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The shell manifest: `astryx.shell` in an app's package.json (docs/architecture/app-shell.md §2.2; the platform
 * README's "Generated app shells"). This file is the one description of its shape: `schema.mjs` generates
 * `manifest.schema.json` (an editor's view, held current by `schema.mjs --check`) from these types, and `manifest.js`
 * checks a manifest against the same keys (its tests hold the two lists together). The plugin's own options
 * (`capabilities`, `permissions`, `web`, `android`) sit beside `shell` in the `astryx` block and are the plugin's to
 * check.
 */

/** A phone or tablet orientation. */
export type ShellOrientation =
  'portrait' | 'portrait-upside-down' | 'landscape-left' | 'landscape-right';

/** Which device families the iOS app installs on. */
export type ShellDevice = 'phone' | 'tablet';

/** A plist value: a string, number, boolean, or an array or object of the same (no null). */
export type PlistValue =
  string | number | boolean | PlistValue[] | {[key: string]: PlistValue};

/** A deep link the app opens: `CFBundleURLTypes` and the main activity's VIEW intent filters. */
/** A folder of the app bundled whole: iOS a folder reference, Android `assets/<basename>/`. */
export interface ShellResource {
  /** An app-relative folder path such as `"assets/viewer"` (no `..`, `.` or hidden segments; not under node_modules, ios or android). */
  path: string;
  /** How iOS bundles it; `folderReference` (the default and only kind): the folder is copied whole, its name kept, dotfiles included (Android skips hidden entries). */
  ios?: 'folderReference';
  /** How Android bundles it. */
  android?: ShellResourceAndroid;
}

export interface ShellResourceAndroid {
  /** Copy the folder to `app/src/main/assets/<basename>/`; default true. */
  assets?: boolean;
  /** File extensions (no dot) the APK stores uncompressed, so they read by offset; left out, every extension found in the folder (derived by extension). APK-wide, matched as a path suffix (`js` also matches `.mjs`): a folder nothing range-reads names the few it needs, or `[]` to keep everything compressed. */
  noCompress?: string[];
}

export interface ShellLink {
  /** A lower-case URL scheme (letters, digits, `+ . -`; no `://`). */
  scheme: string;
  /** The hosts this scheme opens; left out, every host. */
  hosts?: string[];
}

/** Orientations per device family; a family left out keeps its default (phone: portrait; tablet: all four). */
export interface ShellOrientations {
  phone?: ShellOrientation[];
  tablet?: ShellOrientation[];
}

/** The iOS half of the manifest. */
export interface ShellIos {
  /** The bundle identifier (reverse DNS). A store export may rewrite it at build time. */
  bundleIdentifier: string;
  /** `IPHONEOS_DEPLOYMENT_TARGET` (such as `"15.1"`); left out, React Native's floor. */
  minimumOsVersion?: string;
  /** `TARGETED_DEVICE_FAMILY`; left out, phone and tablet. */
  devices?: ShellDevice[];
  /** The app icon set: `shell/ios/<icon>.appiconset`; left out, `AppIcon`. */
  icon?: string;
  /**
   * Further Info.plist keys: Apple's own key families and the keys the platform declares as the app's to set. Keys the
   * generator or the config plugin writes are refused.
   */
  infoPlist?: {[key: string]: PlistValue};
  /**
   * What iOS may back up of the app's data. `system` (the default): the system's defaults, nothing written. `none`:
   * Info.plist `AstryxBackup` = `none`, and the platform's start pass excludes Documents and Library from backup
   * (Caches never is; Keychain items are this-device-only either way).
   */
  backup?: ShellBackup;
  /**
   * Where the app's HTTP responses may be cached (docs/architecture/http-cache-policy.md). `disk` (the default): iOS's
   * shared URL cache as iOS makes it, on disk under Caches. `memory`: Info.plist `AstryxHTTPCache` = `memory`: from process
   * start the shared cache (React Native's fetch, XMLHttpRequest and image downloads, AstryxFiles' downloads) keeps
   * responses in memory only, as ephemeral URL sessions do, and an earlier launch's disk cache is emptied.
   */
  httpCache?: ShellHttpCache;
  /**
   * The launch screen as Info.plist `UILaunchScreen` instead of the storyboard: `color` names a colour set the app keeps
   * (`shell/ios/<color>.colorset` → `UIColorName`), `image` an image set drawn over it (`shell/ios/<image>.imageset` →
   * `UIImageName`). Apple's route for an exact launch colour: iOS's launch renderer draws a storyboard's system colours
   * but not an asset-catalog colour, so a storyboard view coloured with a colour set falls back to white/black. Left
   * out, the storyboard (`UILaunchStoryboardName`: the app's `shell/ios/LaunchScreen.storyboard`, else the plain one).
   */
  launchScreen?: ShellLaunchScreen;
  /** An entitlements file (`<Name>.entitlements`, `CODE_SIGN_ENTITLEMENTS`); left out, none. */
  entitlements?: {[key: string]: PlistValue};
}

/** The Android half of the manifest. */
export interface ShellAndroid {
  /** The application id (lower-case segments). A store export may pass another with `-PastryxApplicationId`. */
  applicationId: string;
  /** The Kotlin package of the generated shell; left out, the application id. */
  namespace?: string;
  /** `minSdkVersion`, at least 24; left out, React Native's default. */
  minSdkVersion?: number;
  /** `gradle.properties` entries, merged over the template's (`astryxCapabilities` is written from `capabilities`). */
  properties?: {[key: string]: string | number | boolean};
  /** `<application>` meta-data the platform reads (its process-start hooks' opt-outs). */
  metaData?: {[key: string]: string};
  /**
   * Backup parity with iPhone. `none` (the default): `allowBackup="false"` plus data-extraction rules that exclude every
   * domain from cloud backup and device-to-device transfer (Android 12+ transfers an `allowBackup="false"` app's data
   * unless the rules say otherwise). `system`: `allowBackup="true"`, the system's defaults.
   */
  backup?: ShellBackup;
  /**
   * The system's predictive back animations on Android 13–15 (API 33–35): `true` writes
   * `android:enableOnBackInvokedCallback="true"` on `<application>`; left out, `false` (off there). On Android 16 at
   * target SDK 36 the OS turns them on whatever this says. The shell activity's
   * back callback is enabled only while JavaScript can consume back either way, so at the root the system's back-to-home
   * animation plays.
   */
  predictiveBack?: boolean;
  /**
   * Where the app's HTTP responses and images may be cached (docs/architecture/http-cache-policy.md). `disk` (the
   * default): React Native's OkHttp cache (`<cacheDir>/http-cache`) and Fresco's disk caches. `memory`: `<application>`
   * meta-data `org.astryx.platform.httpCache` = `memory`: the app's OkHttp clients get no cache, the platform's image
   * pipeline runs with Fresco's disk caches off (its memory caches stay), and what an earlier launch left in both is
   * deleted at process start.
   */
  httpCache?: ShellHttpCache;
}

/** What Android may copy of the app's data: nothing, or the system's defaults. */
export type ShellBackup = 'none' | 'system';

/** Info.plist `UILaunchScreen`: the launch colour set, and an image set drawn centred over it. */
export interface ShellLaunchScreen {
  /** A colour set the app keeps, `shell/ios/<color>.colorset` (→ `UIColorName`): the whole launch screen's colour. */
  color: string;
  /** An image set the app keeps, `shell/ios/<image>.imageset` (→ `UIImageName`), drawn centred; left out, colour only. */
  image?: string;
}

/** Where the app's HTTP cache lives: on disk (the default) or in memory only. */
export type ShellHttpCache = 'disk' | 'memory';

/** What a profile (`--profile <name>`) may change: a build's identity and entry, never the project's name or ids. */
export interface ShellProfile {
  displayName?: string;
  entry?: string;
  launchModule?: string;
  launchModules?: string[];
  launchArgumentAliases?: string[];
  version?: string;
  build?: number;
  /** A profile's own app icon (a testing build's badge): the same one-PNG derivation. */
  icon?: string;
  orientation?: ShellOrientations;
  ios?: Pick<ShellIos, 'icon' | 'infoPlist' | 'entitlements'>;
  android?: Pick<ShellAndroid, 'properties' | 'metaData'>;
}

/** The `astryx.shell` block of an app's package.json: what `astryx-react-native shell` generates the ios/ and android/ folders from (shell/README.md). */
export interface AstryxShellManifest {
  /** The Xcode project, scheme and target; the Gradle root project; the default AppRegistry module. Letters and digits. */
  name: string;
  /** `CFBundleDisplayName` and Android `app_name`; left out, `name`. */
  displayName?: string;
  /** The Metro bundle root without its extension (`index`, `index.app`); left out, `index`. */
  entry?: string;
  /** The AppRegistry module the app runs; left out, `name`. */
  launchModule?: string;
  /** The modules a launch argument or intent extra may pick instead (a testing profile's); left out, none: the argument is ignored. */
  launchModules?: string[];
  /** Other names the launch argument / intent extra goes by (an app's earlier name, kept for a release); the platform's own is always read. */
  launchArgumentAliases?: string[];
  /** `MARKETING_VERSION` / `versionName`, such as `"1.0"`; left out, `1.0`. */
  version?: string;
  /** `CURRENT_PROJECT_VERSION` / `versionCode`; left out, 1. A build overrides it. */
  build?: number;
  /** Deep links the app opens. */
  links?: ShellLink[];
  /**
   * The app icon as one app-relative 1024×1024 opaque PNG (`"assets/icon.png"`): the iOS icon set (`ios.icon`, a
   * single-size universal image) and the Android launcher bitmaps at every density are derived from it. Left out, the
   * app's own `shell/ios/<set>.appiconset` and `shell/android/res/mipmap-*` (or the template's) are used; both at once fail.
   */
  icon?: string;
  /** App-relative globs of font files, placed on both platforms; a `!` prefix removes matches. */
  fonts?: string[];
  /** Folders of the app copied whole into the app bundle (a bundled web app, a model), found by name on both platforms. */
  resources?: ShellResource[];
  /** `CFBundleLocalizations` (language tags); left out, the template's. */
  localizations?: string[];
  orientation?: ShellOrientations;
  ios: ShellIos;
  android: ShellAndroid;
  /** Named overrides a build picks with `--profile`; several compose in order. */
  profiles?: {[name: string]: ShellProfile};
}

/**
 * @deprecated `astryx.stage` is no longer read: the package no longer ships the `stage` verb. A block left in
 * package.json is ignored with a warning for one minor; delete it.
 */
export interface AstryxStageManifest {
  /** @deprecated No longer read. */
  source?: 'package';
  /** @deprecated No longer read. */
  provider?: string;
}

/**
 * `astryx.preview`, beside `shell`: what a project that runs inside the host app's Preview declares (all optional;
 * `platform/shell/manifest.js` `normalizePreview` checks it, nothing generates from it). `module`, `name`, `port` and
 * `entry` are the CLI `preview` verb's (left out: the app's name, its display name, the start script's port or 8081,
 * `index.js`); `requires`, `ignoreHostCheck` and `fonts` are what the host app hands its host prelude in the project's
 * runtime (`@astryxdesign/react-native/preview/host` `previewPreludeScript`).
 */
export interface AstryxPreviewManifest {
  /** The AppRegistry module the Preview link opens. */
  module?: string;
  /** The display name the link carries. */
  name?: string;
  /** The development server's port. */
  port?: number;
  /** The entry file the server bundles. */
  entry?: string;
  /** Native names (views or modules) the project cannot run without; the host check fails and names a missing one. */
  requires?: string[];
  /** Report the host check but ask the app not to refuse the project on it. */
  ignoreHostCheck?: boolean;
  /** The project's font table, family → weight (`100`…`900`) → the PostScript name registered for it. */
  fonts?: {[family: string]: {[weight: string]: string}};
  /** What the host app's Preview shows behind the project until its first frame (as its launch screen would standalone). */
  launch?: {
    /** A hex colour: `#rgb`, `#rrggbb` or `#rrggbbaa`. */
    backgroundColor?: string;
  };
}

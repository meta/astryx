# Platform extensions: the declared contract

A platform extension is an ordinary React Native library — its own codegen specs, Turbo native modules, Fabric native components,
podspec and Gradle module, autolinked by React Native — that plugs its native modules and views into this package's
capability system. It does so by **declaring a contract** in one file, the way a capability of this package declares
its own in `declarations/<capability>.json`. The contract has three parts: the **typed interface** its JavaScript entry
satisfies, the **test double** it ships, and the **permissions** it needs. The config plugin reads the file for each
extension the app lists, validates it, and writes the permissions exactly as it writes a capability's. A Preview project
is never served an extension and cannot use its permissions.

**What this release ships:** the declaration format (format 2 of `declarations/schema.json`), the shared validation
(`platform/plugin/declarations.js`), the config plugin's `extensions` option, and the repository check that validates
every extension declaration in a checkout. **Not in this release:** the runtime side — registering an extension with
`AstryxPlatform`, `linkState('ext:<name>')`, the authoring kit and the extension's own command-line check. Until it
lands, an extension's native code works in the app runtime as any React Native library does, with no availability probe
of the platform's and no entry in `usePlatformStatus()`; the Preview rule below already holds on every host.

## The declaration

`astryx-extension.json` at the extension package's root (any name: the package's `package.json` names it in
`astryxExtension`), validated against `declarations/schema.json`:

```jsonc
{
  "$schema": "./node_modules/@astryxdesign/react-native/platform/declarations/schema.json",
  "schemaVersion": 2,
  "extension": "barometer", // ^[a-z][a-z0-9-]{1,31}$
  "version": "1.2.0", // equal to package.json's
  "platform": "^0.1", // the range of @astryxdesign/react-native it was written against
  "summary": "Air pressure from the device barometer, and a chart view.",
  "modules": ["AstryxExtBarometer"], // its TurboModule names
  "views": ["AstryxExtChartView"], // its component names
  "testing": {
    // the typed interface and the test double (the contract suite is optional)
    "interface": {"entry": ".", "name": "BarometerExtension"},
    "double": {"entry": "./testing", "name": "mockBarometer"},
    "contract": {"entry": "./testing", "name": "describeBarometerContract"},
  },
  "ios": {
    "frameworks": ["CoreMotion"],
    "usageStrings": [
      {
        "key": "NSMotionUsageDescription",
        "option": "motion",
        "default": "Allow $(PRODUCT_NAME) to read air pressure.",
      },
    ],
  },
  "android": {
    "permissions": [{"name": "android.permission.HIGH_SAMPLING_RATE_SENSORS"}],
    "features": ["android.hardware.sensor.barometer (required=false)"],
  },
}
```

| Field                                                                           | Required            | What it says                                                                                                                                                                                 |
| ------------------------------------------------------------------------------- | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `schemaVersion`                                                                 | yes, `2`            | The format. Capability declarations are format 1; a reader refuses the other.                                                                                                                |
| `extension`                                                                     | yes                 | The extension's name: lower-case letters, digits and hyphens, 2 to 32 characters. Unique among the extensions an app lists.                                                                  |
| `version`                                                                       | yes                 | The package's version; the plugin fails when it differs from `package.json`.                                                                                                                 |
| `platform`                                                                      | yes                 | A semver range over `@astryxdesign/react-native` (`^0.1`, `>=0.1.0 <0.3.0`). Checked at registration once the runtime side ships.                                                            |
| `modules`, `views`                                                              | yes (`[]` for none) | Its native module and component names. **Every one starts with `AstryxExt`**: the prefix is reserved for extensions, and a Preview project runtime refuses it before any table is consulted. |
| `testing.interface`                                                             | yes                 | The typed interface its entry satisfies (below).                                                                                                                                             |
| `testing.double`                                                                | yes                 | The in-memory test double it ships (below).                                                                                                                                                  |
| `testing.contract`                                                              | no                  | Its contract suite, when it ships one: `describeContract(api, harness?)`, the behaviour suite that runs against the double in Jest and against the real module on a device.                  |
| `ios.usageStrings`                                                              | yes (`[]` for none) | Its iOS permissions (below): `{key, option, default?}`; a default only on a hardware-class key.                                                                                              |
| `android.permissions`                                                           | yes (`[]` for none) | Its Android permissions (below).                                                                                                                                                             |
| `ios.frameworks`, `android.libraries`, `android.components`, `android.features` | no                  | Documentation of what its podspec and manifest fragment link and declare; the plugin writes nothing for them.                                                                                |

Any other key fails validation: the format lists every slot it has, so nothing can be smuggled in beside the contract.

## The three contract fields

**Typed interface** — `testing.interface` names the TypeScript interface the extension's entry satisfies, and the
`exports` key of the extension's own package that exports it (`.` for its main entry). It is the extension's public
surface by export name — its objects, views and probes — composed of one interface per object, as this package's own
entries are (`CameraCapabilityModule`, with `AstryxBarcodeApi` beneath it). An app's tests program against it, never
against the native wire. Every object answers the one capability shape: `isAvailable()`, `version()`, and `supports()`
where it has optional features; every call resolves a result (`ok`, `reason`, `message`), subject first with one options
object.

**Test double** — `testing.double` names a factory the extension ships, `(overrides?: Partial<Interface>) => Interface`:
an in-memory implementation of the interface answering every method of the extension's current version, with your
overrides laid over it. It is the same shape as this package's `mock<Entry>Capability()` doubles on `./testing`, so an
app's Jest tests script an extension the way they script a capability, and an extension without a double does not
validate.

**Permissions** — `ios.usageStrings` and `android.permissions` are the same blocks a capability declaration carries, so
the plugin writes them through the one path:

- iOS: each entry is `{key, option, default?}`. `key` is a usage-description key and only such a key
  (`NS…UsageDescription`; no other `Info.plist` key can be declared here). The plugin writes `default` unless the app's
  `Info.plist` already has a value (the app's wins) or the app passes `permissions.<option>` (which wins over both);
  without a default, the app must pass `permissions.<option>` or prebuild fails naming the key. **A default is allowed
  for hardware-class keys only** — `NSBluetoothAlwaysUsageDescription`, `NSBluetoothPeripheralUsageDescription`,
  `NSCameraUsageDescription`, `NSLocalNetworkUsageDescription`, `NSMotionUsageDescription`, `NSNFCReaderUsageDescription`;
  a consent-grade key (location, microphone, speech, contacts, calendars, photos, health, tracking, …) is declared
  without one, so the purpose string a reviewer reads is always the app's own words. One option names one key across
  the capabilities and the extensions an app lists: an extension needing a key a capability declares uses that
  capability's option (`camera` for `NSCameraUsageDescription`), and never a capability's option for another key.
- Android: each entry is `{name, maxSdkVersion?}`, added as `uses-permission` unless the app's manifest declares it
  (either form; the app's stays).

Both lists are required: an extension that needs no permission says so with `[]`. What the plugin writes only for the
Astryx capability owning it — background modes, the sign-in keys and URL type, `configChanges`, the cleartext network
config, `<meta-data>` entries — is refused in an extension's file.

## What the config plugin does

```json
[
  "@astryxdesign/react-native",
  {
    "capabilities": ["camera"],
    "extensions": ["@acme/astryx-ext-barometer", "./extensions/thermo"],
    "permissions": {"motion": "Shows air pressure on the dive screen"}
  }
]
```

For each entry of `extensions` — a package name, found under `node_modules` from the app's root upward, or an
app-relative directory — the plugin reads the package's `package.json`, follows `astryxExtension` to the declaration,
validates it (every finding fails the prebuild, naming the file and the field), and merges its permissions into
`Info.plist` and `AndroidManifest.xml` with the rules above. It prints one notice per extension and platform naming the
keys the extension declares, so a permission arriving from an extension is visible at prebuild. It writes **nothing
else** for an extension: React Native autolinking links its code, so the Podfile helper call and the `astryxCapabilities`
Gradle property stay capability-only. Two listed packages declaring the same extension name fail, as does a listed
package without `astryxExtension`.

Without Expo, declare what the extension's file lists by hand, as for a capability ("Host declarations" in the README).

## Preview: never served, never usable

A Preview project runs code from wherever its bundle URL points, so its runtime is default-deny: it may use the
capabilities of the policy table, and everything else is refused ("Preview boundary" in the README). Extensions sit
outside that table **by construction**:

- Every extension native name starts with `AstryxExt`, and every host — the iOS module and component verdicts, the
  Android gated package — refuses that prefix before any lookup, so no table edit and no future capability can serve an
  extension's module or view to a project. The policy table gains no extension rows.
- An extension's permissions are the **app's**: the plugin writes them to the app's shell for the app runtime. A
  project **cannot use them**. The operating system grants a permission to the app's process — on Android a
  `uses-permission` is process-wide, so a project's process holds it too — and what keeps it out of a project's reach
  is the module boundary: the only permission calls a project can make go through the project permissions module,
  which answers denied or false for everything outside the table, and every `AstryxExt…` module is refused by prefix
  before it is looked up. The declaration has no slot to ask for more: a key naming Preview anywhere in the file
  (`preview`, `previewCapability`, …) fails validation, in the plugin and in the repository check.
- A host that emulates the native side (not a device build) ignores extensions: an `Astryx…` module it does not
  simulate is absent, never stubbed, so an extension's `isAvailable()` is false there.

## Checks

- `node --test platform/plugin/plugin.test.cjs` (from `packages/react-native`): the permissions are written for a
  declared extension (default, override, app value, idempotence), nothing is linked, the notices, every refusal above,
  and every declaration — the package's own and an extension's — against `declarations/schema.json`.
- `node scripts/check-platform-capabilities.mjs` (repository root): every extension declaration in the checkout (a
  `package.json` naming `astryxExtension` under apps, packages, samples or tools) validates with the plugin's own check,
  and the schema's extension kind still requires the three fields with no Preview slot.

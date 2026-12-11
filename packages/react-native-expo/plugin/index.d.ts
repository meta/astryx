// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The Expo config plugin's types (app.plugin.js → plugin/index.js), for an `app.config.ts`:
 *
 *   import type {AstryxPluginOptions} from '@astryxdesign/react-native-expo';
 *   const astryx = {capabilities: ['camera', 'pdf'], permissions: {camera: 'Scan documents'}} satisfies AstryxPluginOptions;
 *   export default {expo: {plugins: [['@astryxdesign/react-native-expo', astryx]]}};
 *
 * The keys and shapes are the library's platform/plugin/options.schema.json, which normalize() checks at prebuild (an
 * unknown key fails there too); the capability and permission names are the library's declarations/ (its
 * `./declarations` lists the capabilities; this package's tests hold these unions to that folder). The pure functions
 * below are the library's own (this package hands them on from the installed library of the same version).
 */
declare function withAstryxExpo<Config extends object>(
  config: Config,
  options?: withAstryxExpo.AstryxPluginOptions | null,
): Config;

declare namespace withAstryxExpo {
  /** A capability an app may list: its native code is linked and its host declarations written. */
  type Capability =
    | 'camera'
    | 'controls'
    | 'media'
    | 'microphone'
    | 'navigation'
    | 'pdf'
    | 'photos'
    | 'web';

  /** A `permissions` key: the usage-string option a capability declares (`ios.usageStrings[].option`). */
  type PermissionOption = 'camera' | 'microphone' | 'photoLibrary';

  /** A `privacy` key: an app-reason option a capability declares (`ios.privacy.accessedApiTypes[].appReasons[].option`). */
  type PrivacyOption = 'displaysAvailableBytes';

  /** One project callback host: where a project's namespace-less callback may come from. */
  interface ProjectCallbackHost {
    /** The callback host on the scheme (lower-case). */
    host: string;
    /** The sign-in URL prefixes that may name it: https endpoints with a path (http only to this device). */
    authorize: string[];
    /** The query parameter carrying the client id on those endpoints. */
    clientParameter?: string;
    /** Every client id the app itself signs in with on that host. */
    ownClientIds: string[];
    /** A regular expression a project's client id must match. */
    clientShape?: string;
  }

  /** The web capability's sign-in options (ignored, with a warning, when `web` is not listed). */
  interface WebOptions {
    /** The dedicated callback URL scheme (lower-case; letters, digits, `+ . -`); keep it apart from expo.scheme. */
    callbackScheme?: string;
    /** The app's own callback hosts on that scheme, beside `oauth` and each project callback host. */
    callbackHosts?: string[];
    /** Hosts a project may wait on without state, merged with the app's. */
    statelessCallbackHosts?: string[];
    /**
     * @deprecated No Info.plist key turns the sign-in's URL claim on; the plugin writes the claim into SceneDelegate and
     * AppDelegate with `web` listed, and `false` leaves those edits out. Removed in 0.8.0.
     */
    claimsOpenURL?: boolean;
    /** The project callback table, merged by host with the app's entries. */
    projectCallbackHosts?: ProjectCallbackHost[];
    /** The web view's private WebKit hardening switches. */
    privateHardening?: boolean;
  }

  /** iOS shell options. */
  interface IosOptions {
    /**
     * React Native's core: `false` (the default) builds it from source, so Release compiles out the prebuilt core's
     * assertions (O(n²) unmount checks that get a Release app killed on a long list); `true` links the prebuilt core
     * for build speed and keeps them.
     */
    prebuiltCore?: boolean;
    /**
     * Hermes for Release builds: `'tuned'` (the default) uses the -O3 + ThinLTO build of React Native's own Hermes tag
     * when one is available (the engine package installed in the app); `'stock'` keeps React Native's Release engine.
     * Debug always keeps React Native's debug engine.
     */
    hermes?: 'tuned' | 'stock';
  }

  /** Android shell options. */
  interface AndroidOptions {
    /** Adds `fontScale` to MainActivity's configChanges (an app whose activity relayouts itself on a font-scale change). */
    fontScaleInPlace?: boolean;
    /** The plain-http rule's meta-data: `false` writes `disabled`, `true` writes `on`, unset leaves the app's entry. */
    cleartextPolicy?: boolean;
    /** The Preview image pipeline's meta-data (with `preview` listed): `false` writes `disabled`, `true` writes `on`. */
    /** The app's image pipeline (core's install hook): `false` opts out, `true` writes on. */
    imagePipeline?: boolean;
    /** @deprecated Set `imagePipeline`. Removed in 0.8.0. */
    previewImagePipeline?: boolean;
  }

  /** The plugin's options: `["@astryxdesign/react-native", options]` in app.json / app.config. */
  interface AstryxPluginOptions {
    /** The capabilities the app opts in (order and case do not matter). `preview` is host-only (the host app's project host): another app listing it is warned. */
    capabilities?: Capability[];
    /**
     * Purpose strings by option name, overriding the declaration's default and the app's own Info.plist value. The keys
     * are the capabilities' options, so a typo is refused; a listed extension's own option (its declaration's) is beyond
     * them — write it with a type assertion (`{barometer: '…'} as AstryxPluginOptions['permissions']`).
     */
    permissions?: Partial<Record<PermissionOption, string>>;
    /**
     * Privacy-manifest reason codes the app needs for what it does with a value a capability hands it: `true` has the
     * shell generator merge the code into the app's PrivacyInfo.xcprivacy (`displaysAvailableBytes`: the app shows
     * storage's `availableBytes` to the person, disk space 85F4.1). The platform's own codes are merged always.
     */
    privacy?: Partial<Record<PrivacyOption, boolean>>;
    web?: WebOptions;
    ios?: IosOptions;
    android?: AndroidOptions;
    appearance?: AppearanceOptions;
    /**
     * Platform extensions the app uses: package names or app-relative directories whose package.json names an
     * `astryxExtension` declaration; each is resolved from the app and validated at prebuild, its permissions written
     * like a capability's.
     */
    extensions?: string[];
  }

  /** The appearance override's options (core: AstryxAppearance). */
  interface AppearanceOptions {
    /**
     * Opts in to the launch link's appearance (AstryxAppearance): the URL query parameter (`'mode'`) whose
     * value `light` / `dark` / `system`, on a link with one of the app's own schemes, is applied natively for this run
     * only (cold: from the first frame; warm: at once), as `setOverride(value, {persist: false})`. Info.plist
     * `AstryxAppearanceLaunchLinkParameter`; Android `<application>` meta-data `org.astryx.platform.appearance.launchLinkParameter`.
     */
    launchLinkParameter?: string;
  }

  /** Where `extensions` entries resolve from (the app's project root; default: the working directory). */
  interface PluginContext {
    projectRoot?: string;
    /** The Podfile's folder (default <projectRoot>/ios), for a package folder the app reaches by no installed name. */
    podfileDir?: string;
  }

  /** A listed extension, resolved: the option text, the extension's name, its declaration file and the declaration itself. */
  interface ResolvedExtension {
    spec: string;
    name: string;
    file: string;
    declaration: Record<string, unknown>;
  }

  /** What normalize() returns: the options checked and filled in. */
  interface NormalizedOptions {
    /** The listed capabilities, sorted and deduplicated. */
    capabilities: Capability[];
    /** The listed capabilities with native code to opt in (the reserved ones left out). */
    linked: Capability[];
    /** The listed extensions, sorted by name; their permissions are written, nothing is linked. */
    extensions: ResolvedExtension[];
    permissions: Partial<Record<PermissionOption, string>>;
    privacy: Partial<Record<PrivacyOption, boolean>>;
    /** Options given for a capability the app did not list (the plugin prints them once). */
    warnings: string[];
    web: {
      callbackScheme: string | null;
      /** `oauth`, the app's own hosts and each project callback host. */
      callbackHosts: string[];
      projectCallbackHosts: ProjectCallbackHost[];
      statelessCallbackHosts: string[];
      /** Whether the plugin writes the sign-in's URL claim into SceneDelegate and AppDelegate (`web.claimsOpenURL` unless false). */
      claimsOpenURL: boolean;
      privateHardening: boolean;
    };
    ios: {
      /** React Native's core: built from source (the default) or, with the opt-in, prebuilt. */
      prebuiltCore: boolean;
      /** Hermes for Release builds: the tuned engine when available (the default) or React Native's stock one. */
      hermes: 'tuned' | 'stock';
    };
    android: {
      fontScaleInPlace: boolean;
      /** null: the option was not given (the app's own entry stays). */
      cleartextPolicy: boolean | null;
      imagePipeline: boolean | null;
      previewImagePipeline: boolean | null;
    };
    /** null: not opted in (the app's own entry stays). */
    appearance: {launchLinkParameter: string | null};
  }

  /** One gradle.properties item as expo/config-plugins hands them (`property` items carry `key` and `value`). */
  interface GradlePropertiesItem {
    type: 'property' | 'comment' | 'empty';
    key?: string;
    value?: string;
  }

  /** An Info.plist as expo/config-plugins hands it: keys to plist values. */
  type InfoPlist = Record<string, unknown>;

  /** An AndroidManifest in expo/config-plugins' xml2js shape: `{manifest: {$, 'uses-permission': [...], application: [{$, activity: [...], 'meta-data': [...]}]}}`. */
  interface AndroidManifest {
    manifest: {
      $?: Record<string, string>;
      application?: Array<
        Record<string, unknown> & {$?: Record<string, string>}
      >;
      [element: string]: unknown;
    };
  }

  /** The plugin itself, as expo/config-plugins calls it: `(config, options) => config`. */
  type AstryxConfigPlugin = <Config extends object>(
    config: Config,
    options?: AstryxPluginOptions | null,
  ) => Config;
  const withAstryxExpo: AstryxConfigPlugin;
  /** The same plugin under the name the library's plugin had before Expo support moved here. */
  const withAstryxPlatform: AstryxConfigPlugin;

  /** The options checked against options.schema.json and the declarations; throws on the first problem. */
  function normalize(
    options?: AstryxPluginOptions | null,
    context?: PluginContext,
  ): NormalizedOptions;
  /** Info.plist with the listed capabilities' and extensions' declarations merged in (pure; what the iOS mod applies). */
  function applyInfoPlist(
    plist: InfoPlist,
    options?: AstryxPluginOptions | null,
    context?: PluginContext,
  ): InfoPlist;
  /** The app's PrivacyInfo.xcprivacy (as plain data) with core's and the listed capabilities' required-reason API lines merged in (pure; the shell generator writes the result). */
  function applyPrivacyManifest(
    manifest: InfoPlist,
    options?: AstryxPluginOptions | null,
    context?: PluginContext,
  ): InfoPlist;
  /** The Podfile text with the helper's require and the capability call after each live `use_native_modules!`. */
  function applyPodfile(
    text: string,
    options?: AstryxPluginOptions | null,
    context?: PluginContext,
  ): string;
  /** The name the app at `projectRoot` resolves the library by (open, registry or alias name), or null. */
  function installedName(projectRoot: string): string | null;
  /** gradle.properties items with the one `astryxCapabilities` property. */
  function applyGradleProperties(
    items: GradlePropertiesItem[],
    options?: AstryxPluginOptions | null,
    context?: PluginContext,
  ): GradlePropertiesItem[];
  /** The manifest with the listed capabilities' and extensions' declarations merged in (pure; what the Android mod applies). */
  function applyAndroidManifest(
    manifest: AndroidManifest,
    options?: AstryxPluginOptions | null,
    context?: PluginContext,
  ): AndroidManifest;
  /** Problems the plugin does not fix (the app owns them), as warning texts. */
  function androidWarnings(
    manifest: AndroidManifest,
    options?: AstryxPluginOptions | null,
    context?: PluginContext,
  ): string[];
  /** One notice per listed extension and platform, naming the permissions its declaration carries. */
  function extensionNotices(
    options?: AstryxPluginOptions | null,
    context?: PluginContext,
  ): Array<{platform: 'ios' | 'android'; text: string}>;
  /** Every capability the declarations folder names, sorted. */
  const CAPABILITIES: readonly Capability[];
}

export = withAstryxExpo;

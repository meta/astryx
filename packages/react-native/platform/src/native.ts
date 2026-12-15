// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Core's native handles, resolved per platform by file suffix (condition 2 of the native-platform research: codegen
 * spec imports live only in `.ios.ts`/`.android.ts` files). This shared file is what web and any platform without
 * native code load: every handle is absent and every object reports unavailable.
 *
 * Only core's own modules and views are here. Each capability subpath (`src/camera`, `media`, `web`, `pdf`, `controls`,
 * `preview`; one package) registers its handles with the registry in src/nativeHandles.ts under its name; the
 * index signature lets a test lay any capability's handle over them by key (`setNativeForTesting({audio, WebView})`).
 */
import type {PlatformNative} from './nativeTypes';

export type {PlatformNative} from './nativeTypes';

export const native: PlatformNative = {
  haptics: null,
  clipboard: null,
  filePicker: null,
  SymbolView: null,
  MaterialView: null,
  GlassContainer: null,
  IconView: null,
  ImageView: null,
  icons: null,
  images: null,
  VectorView: null,
  ScrollEdge: null,
  GlassView: null,
};

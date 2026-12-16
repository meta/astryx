// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `readBundledAsset(asset, {encoding?})`: the contents of a file the app ships in its own bundle — a `require()`d
 * asset (a module number) or an asset source `{uri}` — as a string (`utf8`, the default, or `base64`). Read-only, and
 * only the running bundle's own assets: no other file-system path, no new permission.
 *
 * Where a `require()`d asset lives depends on the build, which is why `fetch(Image.resolveAssetSource(asset).uri)` is not
 * enough (Android Release hands back a bare resource name, not a URL). The routes, after `Image.resolveAssetSource`:
 *
 * | The asset's URI | Read by |
 * |---|---|
 * | iOS `file://…` inside the app package (or beside the running file bundle) | AstryxFiles 4, natively, streamed |
 * | Android bare resource name (`src_assets_data`, Release) | AstryxFiles 4: `res/raw` by name (`drawable` for images) |
 * | Android `file:///android_asset/…`, `asset://…` | AstryxFiles 4: the app's packaged assets |
 * | `http(s)://…` from the server that served this runtime's JavaScript (Metro in Debug; a Preview project's own server) | `fetch` |
 * | anything else | refused: `BundledAssetError` `not-allowed` |
 *
 * Preview boundary: in a Preview project's runtime the native side decides the namespace (never this JavaScript) and
 * reads only what the project itself brought — files in its own cache (the same rule as its `file://` requests) and,
 * on iOS, an encrypted project's in-memory files — never the host app's package, `res/raw`, packaged assets or any other
 * app file (`not-allowed`); an `http(s)` asset is fetched only from the project's own server (its script's origin).
 * Android does not serve an encrypted project's assets to anything yet (it carries no multi-file assets), so there is
 * nothing to read there.
 *
 * Unlike the rest of the platform API (src/result.ts: nothing rejects) this function resolves the string itself and
 * rejects with a `BundledAssetError` whose `code` is the reason — a bundled asset is part of the app, so a failure is a
 * build problem to surface, not a state to branch on. No size limit: the native side streams the file.
 */
import {Image, NativeModules, TurboModuleRegistry} from 'react-native';
import {callNative, failed, str, type RawResult} from '../nativeCall';
import {hasModuleVersion} from '../modules';
import type {Spec as FilesSpec} from '../specs/NativeAstryxFiles';
import {filesModuleForCalls} from './files';

/** Why `readBundledAsset` failed. */
export type BundledAssetErrorCode =
  /** Not the running bundle's own asset (a path outside it; the host app's asset from a Preview project; another server). */
  | 'not-allowed'
  /** The bundle has no such asset. */
  | 'missing'
  /** Not an asset: not a module number or `{uri}`, or a URI the read cannot parse. */
  | 'invalid-asset'
  /** An encoding other than `utf8` or `base64`. */
  | 'invalid-option'
  /** Not valid UTF-8 (read it as `base64`). */
  | 'invalid-data'
  /** The file could not be read. */
  | 'io'
  /** The asset's server did not answer, or answered outside 2xx (the `fetch` route). */
  | 'network'
  /** No native module here (the web, Jest). */
  | 'no-module'
  /** The binary predates the read (AstryxFiles before revision 4). */
  | 'unsupported'
  /** Anything else. */
  | 'error';

/** The rejection of `readBundledAsset`: `code` says why; `message` is for logs. */
export class BundledAssetError extends Error {
  readonly code: BundledAssetErrorCode;
  constructor(code: BundledAssetErrorCode, message?: string) {
    super(
      message !== undefined && message.length > 0
        ? message
        : `readBundledAsset: ${code}`,
    );
    this.name = 'BundledAssetError';
    this.code = code;
  }
}

export interface ReadBundledAssetOptions {
  /** `utf8` (default) or `base64` (binary data). */
  encoding?: 'utf8' | 'base64';
}

/** The asset: a `require()`d module number, or an asset source with its URI. */
export type BundledAsset = number | {readonly uri: string};

/** The AstryxFiles revision that reads bundled assets. */
export const READ_BUNDLED_ASSET_REVISION = 4;

const NATIVE_REASONS: Readonly<Record<string, BundledAssetErrorCode>> = {
  'not-allowed': 'not-allowed',
  'missing-file': 'missing',
  'invalid-uri': 'invalid-asset',
  'invalid-option': 'invalid-option',
  'invalid-data': 'invalid-data',
  io: 'io',
  'no-namespace': 'not-allowed',
  unsupported: 'unsupported',
  'no-module': 'no-module',
};

let filesOverride: FilesSpec | null | undefined;
let scriptURLOverride: string | null | undefined;
let fetchOverride: typeof fetch | undefined;

/** @internal Test seam: the files module (`undefined` restores AstryxFiles' own — `/testing`'s `mockPlatform({files})` included —, `null` simulates its absence). */
export function setBundledAssetFilesModuleForTesting(
  next: FilesSpec | null | undefined,
): void {
  filesOverride = next;
}

/** @internal Test seam: this runtime's script URL (`undefined` restores the real one). */
export function setBundledAssetScriptURLForTesting(
  next: string | null | undefined,
): void {
  scriptURLOverride = next;
}

/** @internal Test seam: the `fetch` the http route uses (`undefined` restores the global). */
export function setBundledAssetFetchForTesting(
  next: typeof fetch | undefined,
): void {
  fetchOverride = next;
}

const files = (): FilesSpec | null =>
  filesOverride !== undefined ? filesOverride : filesModuleForCalls();

/** The URL this runtime's JavaScript was loaded from (React Native's SourceCode constant), or null. */
function scriptURL(): string | null {
  if (scriptURLOverride !== undefined) {
    return scriptURLOverride;
  }
  try {
    type SourceCode =
      {getConstants?: () => {scriptURL?: unknown}} | null | undefined;
    const module =
      (TurboModuleRegistry.get('SourceCode') as SourceCode) ??
      (NativeModules.SourceCode as SourceCode);
    const value = module?.getConstants?.().scriptURL;
    return typeof value === 'string' && value.length > 0 ? value : null;
  } catch {
    return null;
  }
}

/** `scheme://host[:port]` of an http(s) URL, lower-cased; null otherwise. */
export function httpOrigin(url: string): string | null {
  const match = /^(https?):\/\/([^/?#@]*@)?([^/?#]+)/i.exec(url);
  if (match === null) {
    return null;
  }
  const scheme = match[1]!.toLowerCase();
  let host = match[3]!.toLowerCase();
  if (
    (scheme === 'http' && host.endsWith(':80')) ||
    (scheme === 'https' && host.endsWith(':443'))
  ) {
    host = host.slice(0, host.lastIndexOf(':'));
  }
  return `${scheme}://${host}`;
}

/** Which route reads `uri`: `fetch` (the script's own server), `native`, or a refusal. */
export function bundledAssetRoute(
  uri: string,
  script: string | null,
): 'fetch' | 'native' | 'not-allowed' {
  if (/^https?:/i.test(uri)) {
    const own = script !== null ? httpOrigin(script) : null;
    const origin = httpOrigin(uri);
    return own !== null && origin !== null && own === origin
      ? 'fetch'
      : 'not-allowed';
  }
  return 'native';
}

/** The asset's URI as React Native resolves it for this build; throws `invalid-asset` / `missing`. */
function resolveUri(asset: BundledAsset): string {
  if (typeof asset === 'number') {
    if (!Number.isInteger(asset)) {
      throw new BundledAssetError(
        'invalid-asset',
        'Not an asset module number',
      );
    }
    const source = Image.resolveAssetSource(asset) as
      {uri?: unknown} | null | undefined;
    const uri = source?.uri;
    if (typeof uri !== 'string' || uri.length === 0) {
      throw new BundledAssetError(
        'missing',
        'No asset with this module number in this bundle',
      );
    }
    return uri;
  }
  if (
    typeof asset === 'object' &&
    asset !== null &&
    typeof (asset as {uri?: unknown}).uri === 'string' &&
    asset.uri.length > 0
  ) {
    return asset.uri;
  }
  throw new BundledAssetError(
    'invalid-asset',
    'Pass a require()d asset or {uri}',
  );
}

/** @internal Base64 of `text`'s UTF-8 bytes (no DOM or Node globals; `/testing`'s files fake uses it). */
export function utf8Base64(text: string): string {
  const bytes: number[] = [];
  for (let index = 0; index < text.length; index += 1) {
    let code = text.charCodeAt(index);
    if (code >= 0xd800 && code <= 0xdbff && index + 1 < text.length) {
      const low = text.charCodeAt(index + 1);
      if (low >= 0xdc00 && low <= 0xdfff) {
        code = 0x10000 + ((code - 0xd800) << 10) + (low - 0xdc00);
        index += 1;
      }
    }
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 63));
    } else if (code < 0x10000) {
      bytes.push(
        0xe0 | (code >> 12),
        0x80 | ((code >> 6) & 63),
        0x80 | (code & 63),
      );
    } else {
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 63),
        0x80 | ((code >> 6) & 63),
        0x80 | (code & 63),
      );
    }
  }
  return toBase64(new Uint8Array(bytes).buffer);
}

/** Base64 of an ArrayBuffer (the fetch route's `base64`). */
function toBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const alphabet =
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let out = '';
  let index = 0;
  for (; index + 2 < bytes.length; index += 3) {
    const n =
      (bytes[index]! << 16) | (bytes[index + 1]! << 8) | bytes[index + 2]!;
    out +=
      alphabet[(n >> 18) & 63]! +
      alphabet[(n >> 12) & 63]! +
      alphabet[(n >> 6) & 63]! +
      alphabet[n & 63]!;
  }
  const rest = bytes.length - index;
  if (rest === 1) {
    const n = bytes[index]! << 16;
    out += `${alphabet[(n >> 18) & 63]!}${alphabet[(n >> 12) & 63]!}==`;
  } else if (rest === 2) {
    const n = (bytes[index]! << 16) | (bytes[index + 1]! << 8);
    out += `${alphabet[(n >> 18) & 63]!}${alphabet[(n >> 12) & 63]!}${alphabet[(n >> 6) & 63]!}=`;
  }
  return out;
}

async function readByFetch(
  uri: string,
  encoding: 'utf8' | 'base64',
): Promise<string> {
  const doFetch = fetchOverride ?? fetch;
  let response: Response;
  try {
    response = await doFetch(uri);
  } catch (error) {
    throw new BundledAssetError(
      'network',
      error instanceof Error ? error.message : String(error),
    );
  }
  if (response.status === 404) {
    throw new BundledAssetError('missing', 'The server has no such asset');
  }
  if (!response.ok) {
    throw new BundledAssetError('network', `HTTP ${response.status}`);
  }
  return encoding === 'base64'
    ? toBase64(await response.arrayBuffer())
    : await response.text();
}

async function readNatively(
  uri: string,
  encoding: 'utf8' | 'base64',
): Promise<string> {
  const module = files();
  if (module === null) {
    throw new BundledAssetError('no-module', 'No AstryxFiles module here');
  }
  if (!hasModuleVersion(module, READ_BUNDLED_ASSET_REVISION)) {
    throw new BundledAssetError(
      'unsupported',
      `This binary's AstryxFiles predates revision ${READ_BUNDLED_ASSET_REVISION}`,
    );
  }
  const raw = await callNative(module, 'readBundledAsset', {uri, encoding});
  if (failed(raw)) {
    throw new BundledAssetError(
      NATIVE_REASONS[raw.reason] ?? 'error',
      raw.message,
    );
  }
  const result = raw as RawResult;
  if (str(result?.status) === 'ok' && typeof result?.data === 'string') {
    return result.data;
  }
  throw new BundledAssetError(
    NATIVE_REASONS[str(result?.reason)] ?? 'error',
    str(result?.message),
  );
}

/**
 * The contents of `asset`, a file the running bundle ships (see the file comment for the routes and the Preview
 * boundary). Rejects with a `BundledAssetError`.
 */
export async function readBundledAsset(
  asset: BundledAsset,
  options: ReadBundledAssetOptions = {},
): Promise<string> {
  const encoding = options.encoding ?? 'utf8';
  if (encoding !== 'utf8' && encoding !== 'base64') {
    throw new BundledAssetError('invalid-option', 'encoding is utf8 or base64');
  }
  const uri = resolveUri(asset);
  const route = bundledAssetRoute(uri, scriptURL());
  if (route === 'not-allowed') {
    throw new BundledAssetError(
      'not-allowed',
      "Not served by this runtime's own server",
    );
  }
  return route === 'fetch'
    ? readByFetch(uri, encoding)
    : readNatively(uri, encoding);
}

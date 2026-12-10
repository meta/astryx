// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * `AstryxClientIdentity`: hardware-backed TLS client identities for the calling runtime (the app, or one Preview
 * project; never shared). Exploration-only; no third-party dependency.
 *
 * ```ts
 * const key = await AstryxClientIdentity.createKey('work');           // Secure Enclave / StrongBox; {ok, publicKey, isHardwareBacked}
 * const csr = await AstryxClientIdentity.createCsr('work', {subject: [{type: 'CN', value: 'Ada'}], altNames: [{type: 'email', value: 'ada@example.com'}]});
 * // …send csr.csr (PEM) to your CA, get PEM certificates back…
 * await AstryxClientIdentity.storeCertificate('work', [leafPem, intermediatePem]);
 * await AstryxClientIdentity.bindToHosts('work', ['api.example.com']); // presented by fetch, XHR, images, WebSocket —
 *   only to the host the app's code asked for (never a host a redirect led to), and never for a URL content chose unless
 *   the app lists its host in `setContentIdentityHosts` (src/network/untrusted.ts)
 * ```
 *
 * Every call resolves an `AstryxResult` (src/result.ts), never rejects: `{ok: true, …}` or `{ok: false, reason,
 * message?}` (`no-module` without the native side, `unsupported` on an older binary; `bindToHosts` answers
 * `not-presentable` where requests cannot present one: the app's own runtime unless the app declares it; `not-allowed`
 * when a Preview project's consent was declined — a common reason, src/result.ts).
 */
import {Platform} from 'react-native';
import type {AstryxCapability} from '../capability';
import {
  callNative,
  failed,
  failureFrom,
  list,
  str,
  type RawResult,
} from '../nativeCall';
import {moduleVersion} from '../modules';
import type {AstryxFailure, AstryxResult} from '../result';
import type {Spec} from '../specs/NativeAstryxClientIdentity';
import {identityModule} from './module';

/** The reasons `AstryxClientIdentity` answers besides the common ones (src/result.ts). */
export type IdentityReason =
  | 'invalid-label'
  | 'exists'
  | 'no-secure-hardware'
  | 'no-key'
  | 'invalid-subject'
  | 'invalid-certificate'
  | 'key-mismatch'
  | 'invalid-host'
  /** `bindToHosts` in a runtime whose requests cannot present an identity (the app's own, unless the app declares it). */
  | 'not-presentable'
  /** useSystemIdentity: no screen to show the system's certificate picker on. */
  | 'no-activity'
  /** useSystemIdentity where the platform has no system certificate store for apps (iOS) — a platform limit, probe `supports('systemIdentity')`. */
  | 'no-system-identities';

/**
 * `createKey`'s result. `isSimulator` is the one documented optional detail (src/result.ts: `reason` stays what an app
 * branches on): present and true on the iOS Simulator or an Android emulator, on the `ok` and the failure branch alike;
 * absent on a device and on an older binary. A simulator-only path (one that skips a device certificate, say) hangs
 * on it or on `AstryxClientIdentity.isSimulator()`, never on a `no-secure-hardware` failure alone — a device can answer
 * that too.
 */
export type CreateKeyResult =
  | AstryxResult<
      {
        publicKey: string;
        /** The private key lives in secure hardware (Secure Enclave, StrongBox or TEE). */
        isHardwareBacked: boolean;
        /** True on the iOS Simulator or an Android emulator only (see `CreateKeyResult`). */
        isSimulator?: boolean;
        /** @deprecated Use `isHardwareBacked`. Removed in 0.2.0. */
        hardware: boolean;
      },
      IdentityReason
    >
  | (AstryxFailure<IdentityReason> & {readonly isSimulator?: boolean});
export type CreateCsrResult = AstryxResult<{csr: string}, IdentityReason>;
export type SignResult = AstryxResult<{signature: string}, IdentityReason>;
export type IdentityDoneResult = AstryxResult<
  Record<never, never>,
  IdentityReason
>;
export type IdentityInfoResult = AstryxResult<
  {info: ClientIdentityInfo | null},
  IdentityReason
>;
export type IdentityListResult = AstryxResult<
  {identities: ClientIdentityInfo[]; namespace: string},
  IdentityReason
>;
/** @deprecated Use `AstryxFailure<IdentityReason>`. Removed in 0.2.0. */
export type IdentityFailure = AstryxFailure<IdentityReason>;

export interface ClientIdentityInfo {
  label: string;
  hasCertificate: boolean;
  /** The private key lives in secure hardware (Secure Enclave, StrongBox or TEE). */
  isHardwareBacked: boolean;
  /** The leaf's subject summary (its common name). */
  subject: string;
  /** The leaf's validity, as timestamps (ms since 1970); null when unknown. */
  validFromAt: number | null;
  validUntilAt: number | null;
  /** The leaf's SHA-256 fingerprint (hex). */
  sha256: string;
  hosts: string[];
  /** Version 3 (Android): a system KeyChain certificate (useSystemIdentity), not a key of this app's. */
  isSystemIdentity: boolean;
  /** @deprecated Use `isSystemIdentity`. Removed in 0.2.0. */
  system: boolean;
  /** @deprecated Use `isHardwareBacked`. Removed in 0.2.0. */
  hardware: boolean;
  /** @deprecated Use `validFromAt`. Removed in 0.2.0. */
  notBefore: number | null;
  /** @deprecated Use `validUntilAt`. Removed in 0.2.0. */
  notAfter: number | null;
}

export type SubjectField = {type: string; value: string};
export type AltName = {
  type: 'email' | 'dns' | 'uri' | 'ip' | 'upn';
  value: string;
};

/** What a certificate signing request names: the subject's fields in order, and the subject alternative names. */
export interface CreateCsrOptions {
  readonly subject: readonly SubjectField[];
  readonly altNames?: readonly AltName[];
}

const REASONS: ReadonlySet<string> = new Set<
  IdentityReason | 'unsupported' | 'error'
>([
  'invalid-label',
  'exists',
  'no-secure-hardware',
  'no-key',
  'invalid-subject',
  'invalid-certificate',
  'key-mismatch',
  'invalid-host',
  'unsupported',
  'no-activity',
  'not-presentable',
  'no-system-identities',
  'error',
]);

let override: Spec | null | undefined;
const native = (): Spec | null =>
  override !== undefined ? override : identityModule;

/** @internal Test seam (`/testing`): replace the module (`undefined` restores it, `null` simulates its absence). */
export function setClientIdentityModuleForTesting(
  next: Spec | null | undefined,
): void {
  override = next;
}

const failure = (raw: RawResult) => failureFrom<IdentityReason>(raw, REASONS);
const call = (method: keyof Spec, request: object) =>
  callNative(native(), method, request);

/** Reads a native info object defensively (the wire keys `hardware`, `notBefore`, `notAfter` fill both names). */
export function toIdentityInfo(raw: RawResult): ClientIdentityInfo {
  const time = (value: unknown) =>
    typeof value === 'number' && value >= 0 ? value : null;
  const isHardwareBacked = raw?.hardware === true;
  const validFromAt = time(raw?.notBefore);
  const validUntilAt = time(raw?.notAfter);
  return {
    label: str(raw?.label),
    hasCertificate: raw?.hasCertificate === true,
    isHardwareBacked,
    subject: str(raw?.subject),
    validFromAt,
    validUntilAt,
    sha256: str(raw?.sha256),
    hosts: list(raw?.hosts).filter(
      (host): host is string => typeof host === 'string',
    ),
    isSystemIdentity: raw?.system === true,
    system: raw?.system === true,
    hardware: isHardwareBacked,
    notBefore: validFromAt,
    notAfter: validUntilAt,
  };
}

/**
 * `useSystemIdentity`'s result: the KeyChain alias in use (keep it to skip the picker next time) and the leaf's subject;
 * `cancelled` (a common reason) when the picker was dismissed or no certificate is installed; `no-system-identities` on
 * iOS and the engine.
 */
export type UseSystemIdentityResult = AstryxResult<
  {alias: string; subject: string},
  IdentityReason
>;

const done = (raw: RawResult | AstryxFailure<never>): IdentityDoneResult =>
  failed(raw) ? raw : str(raw?.status) === 'ok' ? {ok: true} : failure(raw);

/** The optional feature of this object: `systemIdentity` (`useSystemIdentity`; Android from version 3 — a platform feature, so the probe is Android plus the method, not a revision). */
export type IdentityFeature = 'systemIdentity';

/** The shape of `AstryxClientIdentity` (what apps program against; `/testing` ships `mockClientIdentity()` for it). */
export interface AstryxClientIdentityApi extends AstryxCapability<IdentityFeature> {
  /** Whether this binary offers a feature: `systemIdentity` on an Android binary with `useSystemIdentity` (iOS and the engine have no system certificate store for apps, whatever their revision). */
  supports(feature: IdentityFeature): boolean;
  /**
   * Whether this binary runs in the iOS Simulator or an Android emulator, from the module's constants (version 4; read
   * natively from what a device cannot set): true, false, or null where the module is absent or predates the constant.
   * The one source for a simulator-only path (with `CreateKeyResult.isSimulator`); never inferred from a
   * `no-secure-hardware` failure, which a device can answer too.
   */
  isSimulator(): boolean | null;
  /**
   * A P-256 key in secure hardware under `label` (`allowSoftware`: a software key where there is none, the Simulator).
   * `invalid-label`, `exists`, `no-secure-hardware`, `not-allowed` (a Preview project's consent declined).
   */
  createKey(
    label: string,
    options?: {allowSoftware?: boolean},
  ): Promise<CreateKeyResult>;
  /** A PEM certificate signing request for the identity's key, naming `subject` and `altNames`. */
  createCsr(label: string, options: CreateCsrOptions): Promise<CreateCsrResult>;
  /** @deprecated Pass one options object: `createCsr(label, {subject, altNames})`. Removed in 0.2.0. */
  createCsr(
    label: string,
    subject: readonly SubjectField[],
    altNames?: readonly AltName[],
  ): Promise<CreateCsrResult>;
  /** Signs base64 `data` (`input: 'digest'`: a 32-byte SHA-256 digest); resolves a DER ECDSA signature, base64. */
  sign(
    label: string,
    data: string,
    options?: {input?: 'message' | 'digest'},
  ): Promise<SignResult>;
  /** Stores the PEM chain (leaf first) for the label's key: `no-key`, `invalid-certificate`, `key-mismatch` (the leaf is not for this key), `invalid-label`. */
  storeCertificate(
    label: string,
    certificates: readonly string[],
  ): Promise<IdentityDoneResult>;
  /** The identity under `label` (`info: null` when there is none): its certificate state, validity, fingerprint and hosts (`invalid-label`). */
  getInfo(label: string): Promise<IdentityInfoResult>;
  /** Every identity of the calling runtime's namespace (never another runtime's), with the namespace. */
  list(): Promise<IdentityListResult>;
  /**
   * The hosts this identity is presented to when they ask for a client certificate. The rule: exact host names in the
   * app's runtime; a Preview project's runtime may also give `*.example.com` for the subdomains of a registrable domain
   * (by the bundled Public Suffix List), never at or above a public suffix (`*.github.io`, `*.com`) — anything else is
   * `invalid-host`. `not-presentable` where the runtime's requests cannot present one (the app's own, unless it declares
   * AstryxAppRuntimeClientIdentity / `astryx_app_runtime_identity`); `no-key`, `invalid-label`, `not-allowed`.
   */
  bindToHosts(
    label: string,
    hosts: readonly string[],
  ): Promise<IdentityDoneResult>;
  /** Deletes the key, its certificate chain and its host binding; `ok` whether or not it was there (`invalid-label`). */
  remove(label: string): Promise<IdentityDoneResult>;
  /** @deprecated Use `supports('systemIdentity')`. Removed in 0.2.0. */
  hasSystemIdentities(): boolean;
  /** Version 3 (Android): a system KeyChain certificate (an MDM's, or the user's) under `label`; iOS answers `no-system-identities`. */
  useSystemIdentity(
    label: string,
    options: {hosts: readonly string[]; alias?: string},
  ): Promise<UseSystemIdentityResult>;
}

export const AstryxClientIdentity: AstryxClientIdentityApi = {
  isAvailable(): boolean {
    return native() !== null;
  },
  version(): number | null {
    return moduleVersion(native());
  },
  isSimulator(): boolean | null {
    const module = native();
    if (module === null || typeof module.getConstants !== 'function')
      return null;
    try {
      const value = (
        module.getConstants() as {simulator?: unknown} | null | undefined
      )?.simulator;
      return typeof value === 'boolean' ? value : null;
    } catch {
      return null;
    }
  },
  async createKey(label, options = {}) {
    const raw = await call('createKey', {
      label,
      ...(options.allowSoftware ? {allowSoftware: true} : null),
    });
    if (failed(raw)) return raw;
    const isHardwareBacked = raw?.hardware === true;
    // The natives mark a Simulator or emulator result with `simulator: true` (both outcomes) and say nothing on a device.
    const simulator =
      typeof raw?.simulator === 'boolean' ? {isSimulator: raw.simulator} : null;
    return str(raw?.status) === 'ok'
      ? {
          ok: true,
          publicKey: str(raw?.publicKey),
          isHardwareBacked,
          ...simulator,
          hardware: isHardwareBacked,
        }
      : {...failure(raw), ...simulator};
  },
  async createCsr(
    label: string,
    subjectOrOptions: CreateCsrOptions | readonly SubjectField[],
    positionalAltNames?: readonly AltName[],
  ) {
    const {subject, altNames = []} = Array.isArray(subjectOrOptions)
      ? {
          subject: subjectOrOptions as readonly SubjectField[],
          altNames: positionalAltNames,
        }
      : (subjectOrOptions as CreateCsrOptions);
    const raw = await call('createCsr', {
      label,
      subject,
      ...(altNames.length > 0 ? {altNames} : null),
    });
    if (failed(raw)) return raw;
    return str(raw?.status) === 'ok'
      ? {ok: true, csr: str(raw?.csr)}
      : failure(raw);
  },
  async sign(label, data, options = {}) {
    const raw = await call('sign', {
      label,
      data,
      ...(options.input ? {input: options.input} : null),
    });
    if (failed(raw)) return raw;
    return str(raw?.status) === 'ok'
      ? {ok: true, signature: str(raw?.signature)}
      : failure(raw);
  },
  async storeCertificate(label, certificates) {
    return done(await call('storeCertificate', {label, certificates}));
  },
  async getInfo(label) {
    const raw = await call('getInfo', {label});
    if (failed(raw)) return raw;
    const status = str(raw?.status);
    if (status === 'ok')
      return {ok: true, info: toIdentityInfo(raw?.info as RawResult)};
    if (status === 'missing') return {ok: true, info: null};
    return failure(raw);
  },
  async list() {
    const raw = await call('list', {});
    if (failed(raw)) return raw;
    if (str(raw?.status) !== 'ok') return failure(raw);
    const identities = (list(raw?.identities) as RawResult[]).map(
      toIdentityInfo,
    );
    // The namespace is what the binary says ('' from a binary that named none), never dressed up as `app`: an unbound runtime never looks like the app.
    return {ok: true, identities, namespace: str(raw?.namespace)};
  },
  async bindToHosts(label, hosts) {
    const result = done(await call('bindToHosts', {label, hosts}));
    // An older binary answered `unsupported` from a present bindToHosts for a runtime that cannot present an
    // identity: that is `not-presentable` (module-level), not the binary-age `unsupported` the wrapper answers itself.
    if (
      !result.ok &&
      result.reason === 'unsupported' &&
      typeof (native() as {bindToHosts?: unknown} | null)?.bindToHosts ===
        'function'
    ) {
      return {...result, reason: 'not-presentable'};
    }
    return result;
  },
  async remove(label) {
    return done(await call('remove', {label}));
  },
  supports(feature) {
    if (feature !== 'systemIdentity') return false;
    // Android only: iOS (and the engine, which models it) have no system certificate store for apps and answer
    // `no-system-identities` from a present method — so neither the method nor the revision says it (iOS is at 4 too).
    const module = native();
    return (
      Platform.OS === 'android' &&
      module !== null &&
      typeof (module as unknown as Record<string, unknown>)
        .useSystemIdentity === 'function'
    );
  },
  hasSystemIdentities(): boolean {
    return AstryxClientIdentity.supports('systemIdentity');
  },
  /**
   * Version 3 (Android): a certificate from the system's KeyChain (an MDM's, or the user's) under `label`, presented to
   * exactly `hosts` (host names, no wildcards). The app's own runtime may; a Preview project only when the app
   * allow-lists it, after a consent dialog naming the project and the hosts. With `alias` (kept from an earlier `ok` in
   * this runtime) it is silent while still granted; otherwise the system's picker asks. `cancelled`: dismissed, declined,
   * or no certificate installed.
   */
  async useSystemIdentity(label, options) {
    const raw = await call('useSystemIdentity', {
      label,
      hosts: [...(options?.hosts ?? [])],
      ...(options?.alias ? {alias: options.alias} : null),
    });
    if (failed(raw)) return raw;
    const status = str(raw?.status);
    if (status === 'ok')
      return {ok: true, alias: str(raw?.alias), subject: str(raw?.subject)};
    if (status === 'cancelled') return {ok: false, reason: 'cancelled'};
    // A present method answering `unsupported` is the platform saying it has no system certificate store (iOS): a
    // platform limit, so the module reason — `unsupported` stays for a binary that predates the method (src/result.ts).
    if (str(raw?.reason) === 'unsupported')
      return {
        ok: false,
        reason: 'no-system-identities',
        ...(str(raw?.message) ? {message: str(raw?.message)} : null),
      };
    return failure(raw);
  },
};

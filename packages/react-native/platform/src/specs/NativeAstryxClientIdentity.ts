// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Codegen spec for the client identity TurboModule (ios/identity/AstryxClientIdentity.mm;
 * android/…/identity/AstryxClientIdentityModule.kt): hardware-backed TLS client identities, one set per runtime
 * namespace (the app's, or one Preview project's). The wrapper is `AstryxClientIdentity` in src/identity/identity.ts.
 *
 * Owner: @astryxdesign/react-native. Platforms: iOS, Android. Since: 2026-11-07.
 * Stability: exploration.
 *
 * A caller creates a P-256 key that never leaves the device's secure hardware (iOS: the Secure Enclave; Android:
 * StrongBox where present, else the TEE), builds a certificate signing request with subject fields and subject
 * alternative names it chooses, sends it to its own certificate authority, and stores the certificate chain it gets
 * back. Bound to hosts (`bindToHosts`), the identity is presented in TLS when those hosts ask for a client certificate,
 * on the calling runtime's own requests (fetch, XMLHttpRequest, images, WebSocket) — never another runtime's. Labels
 * are per namespace: a Preview project cannot see, use or delete another project's or the app's identities.
 *
 * Version history: 1 — initial.
 */
import {TurboModuleRegistry} from 'react-native';
import type {TurboModule} from 'react-native';

export type IdentityKeyRequest = {
  /** The identity's name within this runtime's namespace: 1–64 of A–Z a–z 0–9 . _ - */
  label: string;
  /**
   * Use a software key where the device has no secure hardware (the iOS Simulator, an Android emulator without
   * StrongBox or a TEE-backed Keystore); default false: `no-secure-hardware`.
   */
  allowSoftware?: boolean;
};

export type IdentityKeyResult = {
  /** `ok` or `error`. */
  status: string;
  label: string;
  /** The public key as a DER SubjectPublicKeyInfo, base64. */
  publicKey: string;
  /** Whether the private key lives in secure hardware (Secure Enclave, StrongBox or TEE). */
  hardware: boolean;
  /**
   * Present and true on the iOS Simulator or an Android emulator only (both outcomes), absent on a device: an explicit
   * statement a caller can require before a simulator-only path, never inferred from `no-secure-hardware` (a device
   * can answer that too). `getConstants().simulator` (version 4) says the same without creating a key.
   */
  simulator?: boolean;
  /** For `error`: `invalid-label`, `exists`, `no-secure-hardware`, `not-allowed` (consent refused), `error`. */
  reason: string;
  message: string;
};

export type IdentityNameField = {
  /** `CN`, `O`, `OU`, `C`, `L`, `ST`, `serialNumber`, `UID`, `DC`, `emailAddress`, or a dotted OID. */
  type: string;
  value: string;
};

export type IdentityAltName = {
  /** `email`, `dns`, `uri`, `ip` or `upn` (a user principal name, the otherName 1.3.6.1.4.1.311.20.2.3). */
  type: string;
  value: string;
};

export type IdentityCsrRequest = {
  label: string;
  /** The subject, in order (the first field is the most significant RDN). */
  subject: ReadonlyArray<IdentityNameField>;
  /** Subject alternative names (an extension request in the CSR). */
  altNames?: ReadonlyArray<IdentityAltName>;
};

export type IdentityCsrResult = {
  /** `ok` or `error`. */
  status: string;
  /** PKCS #10, PEM (`-----BEGIN CERTIFICATE REQUEST-----`), signed ECDSA with SHA-256 by the label's key. */
  csr: string;
  /** For `error`: `invalid-label`, `no-key`, `invalid-subject`, `error`. */
  reason: string;
  message: string;
};

export type IdentitySignRequest = {
  label: string;
  /** The bytes to sign, base64. */
  data: string;
  /** `message` (default: SHA-256 of `data` is signed) or `digest` (`data` is already a 32-byte SHA-256 digest). */
  input?: string;
};

export type IdentitySignResult = {
  /** `ok` or `error`. */
  status: string;
  /** A DER ECDSA signature, base64. */
  signature: string;
  reason: string;
  message: string;
};

export type IdentityStoreRequest = {
  label: string;
  /** PEM certificates, leaf first, then intermediates. The leaf's public key must be the label's key. */
  certificates: ReadonlyArray<string>;
};

export type IdentityInfoRequest = {
  label: string;
};

export type IdentityInfo = {
  label: string;
  hasCertificate: boolean;
  hardware: boolean;
  /** The leaf's subject summary (usually its common name); empty without a certificate. */
  subject: string;
  /** Validity, milliseconds since 1970; -1 when unknown (iOS before 18) or without a certificate. */
  notBefore: number;
  notAfter: number;
  /** The leaf's SHA-256 fingerprint, lower-case hex. */
  sha256: string;
  /** The hosts this identity is presented to (bindToHosts). */
  hosts: ReadonlyArray<string>;
  /** Version 3 (Android): a system KeyChain certificate (useSystemIdentity), not a key of this app's. */
  system?: boolean;
};

export type IdentityInfoResult = {
  /** `ok`, `missing` or `error`. */
  status: string;
  info: IdentityInfo;
  reason: string;
  message: string;
};

export type IdentityListRequest = {
  /** Reserved; pass `{}`. */
  detail?: boolean;
};

export type IdentityListResult = {
  status: string;
  identities: ReadonlyArray<IdentityInfo>;
  /** The calling runtime's namespace. */
  namespace: string;
  reason: string;
  message: string;
};

export type IdentityHostsRequest = {
  label: string;
  /**
   * Exact host names (`api.example.com`) or `*.example.com` (its subdomains); the app runtime accepts exact names only
   * (`*.` is `invalid-host` there). Empty: presented nowhere.
   */
  hosts: ReadonlyArray<string>;
};

export type IdentityWriteResult = {
  /** `ok` or `error`. */
  status: string;
  /**
   * For `error`: `invalid-label`, `no-key`, `invalid-certificate`, `key-mismatch` (the leaf is not for this key),
   * `invalid-host`, `not-presentable` (the app's own runtime unless the app declares AstryxAppRuntimeClientIdentity /
   * the Android bool resource astryx_app_runtime_identity; `unsupported` on older builds), `not-allowed`, `error`.
   */
  reason: string;
  message: string;
};

export type IdentitySystemRequest = {
  label: string;
  /** The exact host names (no wildcards) the certificate is presented to; shown in the consent dialog and the picker. */
  hosts: ReadonlyArray<string>;
  /** A KeyChain alias THIS runtime adopted before: used without asking when still granted. */
  alias?: string;
};

export type IdentitySystemResult = {
  /** `ok`, `cancelled` (the picker dismissed, or no certificate installed) or `error`. */
  status: string;
  label: string;
  /** The KeyChain alias in use (keep it to skip the picker next time); empty unless `ok`. */
  alias: string;
  /** The leaf's subject; empty unless `ok`. */
  subject: string;
  /** For `error`: `invalid-label`, `invalid-host`, `exists` (a key identity has this label), `no-activity`, `not-allowed` (this runtime may not use the device's certificates, or the app may not use that one), `not-presentable`, `no-system-identities` (iOS: no system certificate store for apps), `unsupported`, `error`. */
  reason: string;
  message: string;
};

export interface Spec extends TurboModule {
  /**
   * Spec evolution rules (README): this module's behaviour revision (see the history above). `simulator` (version 4,
   * both platforms): true in the iOS Simulator or an Android emulator (its read-only qemu property and emulator
   * hardware), false on a device; absent on a binary before 4.
   */
  getConstants(): {version: number; simulator?: boolean};
  createKey?(request: IdentityKeyRequest): Promise<IdentityKeyResult>;
  createCsr?(request: IdentityCsrRequest): Promise<IdentityCsrResult>;
  sign?(request: IdentitySignRequest): Promise<IdentitySignResult>;
  storeCertificate?(
    request: IdentityStoreRequest,
  ): Promise<IdentityWriteResult>;
  getInfo?(request: IdentityInfoRequest): Promise<IdentityInfoResult>;
  list?(request: IdentityListRequest): Promise<IdentityListResult>;
  bindToHosts?(request: IdentityHostsRequest): Promise<IdentityWriteResult>;
  /** Deletes the key, the certificate chain and the host binding. */
  remove?(request: IdentityInfoRequest): Promise<IdentityWriteResult>;
  /** Version 3 (Android): a system KeyChain certificate under `label` (see IdentitySystemRequest). */
  useSystemIdentity?(
    request: IdentitySystemRequest,
  ): Promise<IdentitySystemResult>;
}

/** This module's behaviour revision, `getConstants().version`: the latest entry of the version history above (contracts.json reads it). */
export const REVISION = 1;

export default TurboModuleRegistry.get<Spec>('AstryxClientIdentity');

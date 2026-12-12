// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxClientIdentity's work on Android, behind its native seam
// (AstryxClientIdentityModule; the contract is src/specs/NativeAstryxClientIdentity.ts), with no React Native type:
// React Native's module
// (AstryxClientIdentityModule.kt) turns its values into these records and forwards; another engine calls it directly.
//
// - Key: an EC P-256 signing key in the Android Keystore, alias `astryx.identity.<namespace>.<label>`, in StrongBox
//   where the device has one (API 28+), else the TEE. `hardware` reports KeyInfo's security level; a key the platform
//   keeps in software (an emulator without a hardware Keystore) is deleted again unless `allowSoftware`.
// - CSR: PKCS #10 built here (Der.kt) with the caller's subject and alternative names, signed SHA256withECDSA.
// - Certificate: the CA's chain (PEM, leaf first) replaces the key's self-signed placeholder (setKeyEntry), once the
//   leaf's public key is checked against the key. The host list and the hardware flag live in a small record in the
//   no-backup directory (`AstryxIdentity/<namespace>/<label>.json`).
// - bindToHosts (version 2): in a Preview project, the hosts its identity is presented to — by the project's OkHttp
//   clients (fetch, XMLHttpRequest, images), its WebSocket connections (network/AstryxProjectNetworking.kt,
//   AstryxIdentityKeyManager.kt); not its web views (a project's web view presents none on Android:
//   AstryxWebViewInfo `clientIdentity`, AstryxWebNavigation.kt). Same host rules as iOS (exact names,
//   `*.example.com`, no wildcard over a public suffix). The app's own runtime: `not-presentable` unless the app opted in
//   (AstryxAppRuntimeIdentity.kt).
// - The Preview boundary (W2b, O3): `client-identity`. `createKey` and `bindToHosts` ask the person first (once per
//   project, remembered; through the engine's capability check, AstryxModuleHost); the other methods follow the decision
//   without asking (they work on keys the project already made after a grant). A refused call rejects its seam promise
//   with `not-allowed` (React Native's module answers `{status: 'error', reason: 'not-allowed', message}`, as usual);
//   useSystemIdentity answers its own record. The app's runtime is never gated.
// The namespace is the calling runtime's (the engine's AstryxModuleHost): `app` in the app's runtime, the project's in a
// Preview project's, so each project's keys are its own. Every call runs on the storage thread.
package org.astryx.platform.identity

import android.content.Context
import android.os.Build
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyInfo
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyFactory
import java.security.KeyPairGenerator
import java.security.KeyStore
import java.security.MessageDigest
import java.security.PrivateKey
import java.security.Signature
import java.security.cert.CertificateFactory
import java.security.cert.X509Certificate
import java.security.spec.ECGenParameterSpec
import org.astryx.platform.AstryxActivities
import org.astryx.platform.AstryxModuleHost
import org.astryx.platform.AstryxPlatformRegistry
import org.astryx.platform.ConsentRequest
import org.astryx.platform.LogRedaction
import org.astryx.platform.PreviewCapability
import org.astryx.platform.notAllowedMessage
import org.astryx.platform.seam.AstryxClientIdentitySeamConstants
import org.astryx.platform.seam.AstryxClientIdentitySeamIdentityCsrRequest
import org.astryx.platform.seam.AstryxClientIdentitySeamIdentityCsrResult
import org.astryx.platform.seam.AstryxClientIdentitySeamIdentityHostsRequest
import org.astryx.platform.seam.AstryxClientIdentitySeamIdentityInfo
import org.astryx.platform.seam.AstryxClientIdentitySeamIdentityInfoRequest
import org.astryx.platform.seam.AstryxClientIdentitySeamIdentityInfoResult
import org.astryx.platform.seam.AstryxClientIdentitySeamIdentityKeyRequest
import org.astryx.platform.seam.AstryxClientIdentitySeamIdentityKeyResult
import org.astryx.platform.seam.AstryxClientIdentitySeamIdentityListRequest
import org.astryx.platform.seam.AstryxClientIdentitySeamIdentityListResult
import org.astryx.platform.seam.AstryxClientIdentitySeamIdentitySignRequest
import org.astryx.platform.seam.AstryxClientIdentitySeamIdentitySignResult
import org.astryx.platform.seam.AstryxClientIdentitySeamIdentityStoreRequest
import org.astryx.platform.seam.AstryxClientIdentitySeamIdentitySystemRequest
import org.astryx.platform.seam.AstryxClientIdentitySeamIdentitySystemResult
import org.astryx.platform.seam.AstryxClientIdentitySeamIdentityWriteResult
import org.astryx.platform.seam.AstryxSeamPromise
import org.astryx.platform.storage.StorageSpace
import org.json.JSONArray
import org.json.JSONObject
import org.astryx.platform.seam.AstryxClientIdentityModule as ClientIdentitySeam

/** AstryxClientIdentity's work as its native seam: any engine calls it with typed values. */
internal class AstryxClientIdentityWork(private val host: AstryxModuleHost) : ClientIdentitySeam {
  private val context: Context
    get() = host.context

  private val ns: String
    get() = host.namespace

  // The module's behaviour revision (spec evolution rules, README; history in src/specs/NativeAstryxClientIdentity.ts).
  // `simulator`: an emulator, by AstryxAppRuntimeIdentity.isEmulator (what a ROM cannot set): a caller needs no probe key.
  override fun constants(): AstryxClientIdentitySeamConstants = AstryxClientIdentitySeamConstants(version = MODULE_VERSION.toDouble(), simulator = AstryxAppRuntimeIdentity.isEmulator)

  /** Runs `work` once the Preview boundary allows `client-identity` (asking first when `ask`); `refused` answers otherwise. */
  private fun gated(ask: Boolean, request: ConsentRequest = ConsentRequest(), refused: (String) -> Unit, work: () -> Unit) =
      host.checkCapability(PreviewCapability.CLIENT_IDENTITY, proceed = work, deny = { reason -> refused(notAllowedMessage(PreviewCapability.CLIENT_IDENTITY, reason)) }, request = request, ask = ask)

  private val keyStore: KeyStore
    get() = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }

  private fun alias(label: String) = AstryxIdentityStore.alias(ns, label)

  private fun validLabel(label: String?): Boolean = AstryxIdentityStore.validLabel(label)

  private fun readRecord(label: String): JSONObject? = AstryxIdentityStore.readRecord(context, ns, label)

  private fun writeRecord(label: String, record: JSONObject) = AstryxIdentityStore.writeRecord(context, ns, label, record)

  private fun privateKey(label: String): PrivateKey? = runCatching { keyStore.getKey(alias(label), null) as? PrivateKey }.getOrNull()

  private fun isHardware(key: PrivateKey): Boolean {
    val info = KeyFactory.getInstance(key.algorithm, "AndroidKeyStore").getKeySpec(key, KeyInfo::class.java)
    return if (Build.VERSION.SDK_INT >= 31) {
      info.securityLevel == KeyProperties.SECURITY_LEVEL_TRUSTED_ENVIRONMENT || info.securityLevel == KeyProperties.SECURITY_LEVEL_STRONGBOX
    } else {
      @Suppress("DEPRECATION")
      info.isInsideSecureHardware
    }
  }

  // createKey results carry `simulator: true` on an emulator only (outside the spec's fields, so older JavaScript ignores
  // it): an explicit statement a caller can require before any emulator-only path, never inferred from a reason.
  private fun keyResult(status: String, label: String, publicKey: String, hardware: Boolean, reason: String = "", message: String = "") =
      AstryxClientIdentitySeamIdentityKeyResult(status = status, label = label, publicKey = publicKey, hardware = hardware, simulator = if (AstryxAppRuntimeIdentity.isEmulator) true else null, reason = reason, message = message)

  private fun keyFailure(reason: String, message: String?, label: String) = keyResult("error", label, "", false, reason, message ?: "")

  private fun write(reason: String? = null, message: String? = null) =
      AstryxClientIdentitySeamIdentityWriteResult(status = if (reason == null) "ok" else "error", reason = reason ?: "", message = message ?: "")

  private fun generate(label: String, strongBox: Boolean) {
    val builder =
        KeyGenParameterSpec.Builder(alias(label), KeyProperties.PURPOSE_SIGN)
            .setAlgorithmParameterSpec(ECGenParameterSpec("secp256r1"))
            .setDigests(KeyProperties.DIGEST_SHA256, KeyProperties.DIGEST_NONE)
    if (strongBox && Build.VERSION.SDK_INT >= 28) builder.setIsStrongBoxBacked(true)
    KeyPairGenerator.getInstance(KeyProperties.KEY_ALGORITHM_EC, "AndroidKeyStore").apply { initialize(builder.build()) }.generateKeyPair()
  }

  override fun createKey(request: AstryxClientIdentitySeamIdentityKeyRequest, promise: AstryxSeamPromise<AstryxClientIdentitySeamIdentityKeyResult>) =
      gated(ask = true, refused = { message -> promise.reject(NOT_ALLOWED, message) }) {
        StorageSpace.runSeam(promise) {
          val label = request.label
          if (!validLabel(label)) return@runSeam keyFailure("invalid-label", "1-64 of A-Z a-z 0-9 . _ -", label)
          if (keyStore.containsAlias(alias(label))) return@runSeam keyFailure("exists", "Remove the identity first", label)
          val allowSoftware = request.allowSoftware == true
          try {
            generate(label, strongBox = true)
          } catch (error: Exception) {
            // StrongBoxUnavailableException (or an older device): the TEE.
            keyStore.deleteEntry(alias(label))
            generate(label, strongBox = false)
          }
          val key = privateKey(label) ?: return@runSeam keyFailure("error", "The key was not created", label)
          val hardware = isHardware(key)
          if (!hardware && !allowSoftware) {
            keyStore.deleteEntry(alias(label))
            // `no-secure-hardware` reads as "an emulator" to callers (a sign-in may take an emulator-only path that skips the
            // device certificate), so only an emulator reports it; on a device a software key is an ordinary `error`.
            return@runSeam keyFailure(if (AstryxAppRuntimeIdentity.isEmulator) "no-secure-hardware" else "error", "This device keeps keys in software", label)
          }
          writeRecord(label, JSONObject().put("hardware", hardware).put("hosts", JSONArray()).put("hasCertificate", false))
          val spki = keyStore.getCertificate(alias(label)).publicKey.encoded
          keyResult("ok", label, Base64.encodeToString(spki, Base64.NO_WRAP), hardware)
        }
      }

  override fun createCsr(request: AstryxClientIdentitySeamIdentityCsrRequest, promise: AstryxSeamPromise<AstryxClientIdentitySeamIdentityCsrResult>) {
    val empty = { reason: String, message: String? -> AstryxClientIdentitySeamIdentityCsrResult(status = "error", csr = "", reason = reason, message = message ?: "") }
    gated(ask = false, refused = { message -> promise.reject(NOT_ALLOWED, message) }) {
      StorageSpace.runSeam(promise) {
        val label = request.label
        if (!validLabel(label)) return@runSeam empty("invalid-label", null)
        val subject = request.subject.map { it.type to it.value }
        val altNames = request.altNames.orEmpty().map { it.type to it.value }
        val name = Der.name(subject).getOrElse { return@runSeam empty("invalid-subject", LogRedaction.result(it.message)) }
        val generalNames = if (altNames.isEmpty()) null else Der.generalNames(altNames).getOrElse { return@runSeam empty("invalid-subject", LogRedaction.result(it.message)) }
        val key = privateKey(label) ?: return@runSeam empty("no-key", "Create the key first")
        val info = Der.requestInfo(name, keyStore.getCertificate(alias(label)).publicKey.encoded, generalNames)
        val signature = Signature.getInstance("SHA256withECDSA").apply { initSign(key); update(info) }.sign()
        AstryxClientIdentitySeamIdentityCsrResult(status = "ok", csr = Der.pem(Der.signedRequest(info, signature), "CERTIFICATE REQUEST"), reason = "", message = "")
      }
    }
  }

  override fun sign(request: AstryxClientIdentitySeamIdentitySignRequest, promise: AstryxSeamPromise<AstryxClientIdentitySeamIdentitySignResult>) {
    val empty = { reason: String, message: String? -> AstryxClientIdentitySeamIdentitySignResult(status = "error", signature = "", reason = reason, message = message ?: "") }
    gated(ask = false, refused = { message -> promise.reject(NOT_ALLOWED, message) }) {
      StorageSpace.runSeam(promise) {
        val label = request.label
        val data = runCatching { Base64.decode(request.data, Base64.DEFAULT) }.getOrNull()
        val digest = request.input == "digest"
        if (!validLabel(label) || data == null || (digest && data.size != 32)) return@runSeam empty("invalid-label", "A label and base64 data (a digest is 32 bytes)")
        val key = privateKey(label) ?: return@runSeam empty("no-key", null)
        val signature = Signature.getInstance(if (digest) "NONEwithECDSA" else "SHA256withECDSA").apply { initSign(key); update(data) }.sign()
        AstryxClientIdentitySeamIdentitySignResult(status = "ok", signature = Base64.encodeToString(signature, Base64.NO_WRAP), reason = "", message = "")
      }
    }
  }

  override fun storeCertificate(request: AstryxClientIdentitySeamIdentityStoreRequest, promise: AstryxSeamPromise<AstryxClientIdentitySeamIdentityWriteResult>) =
      gated(ask = false, refused = { message -> promise.reject(NOT_ALLOWED, message) }) {
        StorageSpace.runSeam(promise) {
          val label = request.label
          if (!validLabel(label)) return@runSeam write("invalid-label")
          val key = privateKey(label) ?: return@runSeam write("no-key")
          val factory = CertificateFactory.getInstance("X.509")
          val chain =
              try {
                request.certificates.flatMap { factory.generateCertificates(it.byteInputStream()).filterIsInstance<X509Certificate>() }
              } catch (error: Exception) {
                return@runSeam write("invalid-certificate", LogRedaction.result(error.message))
              }
          if (chain.isEmpty()) return@runSeam write("invalid-certificate", "PEM certificates, leaf first")
          val expected = keyStore.getCertificate(alias(label)).publicKey.encoded
          if (!chain[0].publicKey.encoded.contentEquals(expected)) return@runSeam write("key-mismatch", "The leaf certificate is not for this key")
          keyStore.setKeyEntry(alias(label), key, null, chain.toTypedArray())
          val record = readRecord(label) ?: JSONObject()
          writeRecord(label, record.put("hasCertificate", true))
          write()
        }
      }

  private fun info(label: String): AstryxClientIdentitySeamIdentityInfo {
    val record = readRecord(label) ?: JSONObject()
    val hasCertificate = record.optBoolean("hasCertificate", false)
    val systemAlias = record.optString("systemAlias").takeIf { it.isNotEmpty() }
    val leaf =
        when {
          !hasCertificate -> null
          systemAlias != null -> if (AstryxSystemIdentityPolicy.allowed(context, ns)) AstryxIdentityStore.systemChain(context, systemAlias)?.firstOrNull() else null
          else -> keyStore.getCertificate(alias(label)) as? X509Certificate
        }
    val hosts = record.optJSONArray("hosts") ?: JSONArray()
    return AstryxClientIdentitySeamIdentityInfo(
        label = label,
        hasCertificate = leaf != null,
        hardware = record.optBoolean("hardware", false),
        subject = leaf?.subjectX500Principal?.name?.let { name -> Regex("(?:^|,)CN=([^,]*)").find(name)?.groupValues?.get(1) ?: name } ?: "",
        notBefore = leaf?.notBefore?.time?.toDouble() ?: -1.0,
        notAfter = leaf?.notAfter?.time?.toDouble() ?: -1.0,
        sha256 = leaf?.let { MessageDigest.getInstance("SHA-256").digest(it.encoded).joinToString("") { b -> "%02x".format(b) } } ?: "",
        hosts = (0 until hosts.length()).map { hosts.getString(it) },
        system = systemAlias != null,
    )
  }

  private fun emptyInfo(label: String) =
      AstryxClientIdentitySeamIdentityInfo(label = label, hasCertificate = false, hardware = false, subject = "", notBefore = -1.0, notAfter = -1.0, sha256 = "", hosts = emptyList(), system = false)

  private fun known(label: String): Boolean = validLabel(label) && (keyStore.containsAlias(alias(label)) || AstryxIdentityStore.systemAlias(context, ns, label) != null)

  override fun getInfo(request: AstryxClientIdentitySeamIdentityInfoRequest, promise: AstryxSeamPromise<AstryxClientIdentitySeamIdentityInfoResult>) =
      gated(ask = false, refused = { message -> promise.reject(NOT_ALLOWED, message) }) {
        StorageSpace.runSeam(promise) {
          val label = request.label
          val known = known(label)
          AstryxClientIdentitySeamIdentityInfoResult(status = if (known) "ok" else "missing", info = if (known) info(label) else emptyInfo(label), reason = "", message = "")
        }
      }

  override fun list(request: AstryxClientIdentitySeamIdentityListRequest, promise: AstryxSeamPromise<AstryxClientIdentitySeamIdentityListResult>) =
      gated(ask = false, refused = { message -> promise.reject(NOT_ALLOWED, message) }) {
        StorageSpace.runSeam(promise) {
          val labels = AstryxIdentityStore.allLabels(context, ns)
          AstryxClientIdentitySeamIdentityListResult(status = "ok", identities = labels.map { info(it) }, namespaceField = ns, reason = "", message = "")
        }
      }

  // Asked per host set (round-2 parity with iOS): the sheet names the hosts; the answer is remembered for that exact set.
  override fun bindToHosts(request: AstryxClientIdentitySeamIdentityHostsRequest, promise: AstryxSeamPromise<AstryxClientIdentitySeamIdentityWriteResult>) {
    val hosts = request.hosts.map { it.trim().lowercase() }.filter { it.isNotEmpty() }.distinct().sorted()
    val consent =
        if (hosts.isEmpty()) ConsentRequest()
        else
          ConsentRequest(
              detail = "It will present its device certificate to ${hosts.joinToString(", ") { sheetName(it) }}.",
              rememberKey = AstryxIdentityStore.consentKey(hosts, system = false),
              action = "use its device certificate with these sites",
          )
    gated(ask = true, request = consent, refused = { message -> promise.reject(NOT_ALLOWED, message) }) {
      StorageSpace.runSeam(promise) {
        // The app's own runtime presents an identity only when the app declared it (manifest meta-data
        // the bool resource astryx_app_runtime_identity; AstryxAppRuntimeIdentity.kt); otherwise binding is refused.
        if (!AstryxAppRuntimeIdentity.servesNamespace(context, ns)) {
          return@runSeam write("not-presentable", "The app's own runtime presents no client identity unless the app sets astryx_app_runtime_identity")
        }
        val label = request.label
        if (!validLabel(label)) return@runSeam write("invalid-label")
        val record = readRecord(label) ?: return@runSeam write("no-key")
        // A system identity's hosts are the ones the person consented to in useSystemIdentity; changing them takes a
        // new useSystemIdentity (and, in a project, a new consent).
        if (record.optString("systemAlias").isNotEmpty()) return@runSeam write(NOT_ALLOWED, "A system identity's hosts are set by useSystemIdentity")
        val (valid, refused) = AstryxIdentityStore.validateHosts(request.hosts)
        if (valid == null) return@runSeam write("invalid-host", "Not a host name, or a wildcard over a public suffix: $refused")
        // The app runtime's opt-in binds exact hosts only (no wildcard); project runtimes keep wildcards under the PSL.
        AstryxIdentityStore.refusedForNamespace(ns, valid)?.let { return@runSeam write("invalid-host", "The app's runtime binds exact hosts; a Preview project may use a registrable-domain wildcard: $it") }
        writeRecord(label, record.put("hosts", JSONArray(valid)))
        write()
      }
    }
  }

  override fun remove(request: AstryxClientIdentitySeamIdentityInfoRequest, promise: AstryxSeamPromise<AstryxClientIdentitySeamIdentityWriteResult>) =
      gated(ask = false, refused = { message -> promise.reject(NOT_ALLOWED, message) }) {
        StorageSpace.runSeam(promise) {
          val label = request.label
          if (!validLabel(label)) return@runSeam write("invalid-label")
          AstryxIdentityStore.remove(context, ns, label)
          write()
        }
      }

  private fun systemResult(status: String, label: String, alias: String = "", subject: String = "", reason: String = "", message: String? = "") =
      AstryxClientIdentitySeamIdentitySystemResult(status = status, label = label, alias = alias, subject = subject, reason = reason, message = message ?: "")

  private fun systemFailure(reason: String, message: String?, label: String) = systemResult("error", label, reason = reason, message = message)

  /**
   * Version 3: a system identity — a certificate in Android's KeyChain (installed by the device's administrator, e.g. an
   * MDM's, or by its user) — under `label`, bound to exactly `hosts` (host names, no wildcards), presented like the others
   * (getInfo, list, remove; never createCsr, sign, storeCertificate, and bindToHosts refuses it: its hosts change only
   * through a new useSystemIdentity). Who may: AstryxSystemIdentityPolicy (the app's runtime; a Preview project the app
   * allow-lists, after an Astryx consent dialog naming the project and the hosts; never an unbound runtime). With
   * `alias` that THIS namespace adopted before (and still granted) it is silent; otherwise the system picker asks
   * (KeyChain.choosePrivateKeyAlias, preselecting `alias`; the first host shown as the requester). The picker returning
   * nothing (dismissed, or no certificate installed), or the consent declined, is `cancelled`. The key stays in KeyChain;
   * remove() forgets it here only.
   */
  override fun useSystemIdentity(request: AstryxClientIdentitySeamIdentitySystemRequest, promise: AstryxSeamPromise<AstryxClientIdentitySeamIdentitySystemResult>) {
    val label = request.label
    if (!validLabel(label)) return promise.resolve(systemFailure("invalid-label", "1-64 of A-Z a-z 0-9 . _ -", label))
    val decision = AstryxSystemIdentityPolicy.decide(ns, AstryxSystemIdentityPolicy.projectUrls(context))
    if (decision == AstryxSystemIdentityPolicy.Decision.REFUSED) {
      return promise.resolve(systemFailure(NOT_ALLOWED, "This runtime may not use the device's certificates (${AstryxSystemIdentityPolicy.PROJECTS_META_DATA})", label))
    }
    if (!AstryxAppRuntimeIdentity.servesNamespace(context, ns)) {
      return promise.resolve(systemFailure("not-presentable", "The app's own runtime presents no client identity unless the app declares it", label))
    }
    val (hosts, refused) = AstryxIdentityStore.validateHosts(request.hosts)
    if (hosts == null || !AstryxSystemIdentityPolicy.exactHostsOnly(hosts)) {
      return promise.resolve(systemFailure("invalid-host", "Exact host names only, at least one${refused?.let { ": $it" } ?: ""}", label))
    }
    val wanted = request.alias?.takeIf { it.isNotEmpty() }
    val adopt = { chosen: String ->
      StorageSpace.runSeam(promise) {
        if (keyStore.containsAlias(alias(label))) return@runSeam systemFailure("exists", "A key identity has this label", label)
        val pair = AstryxIdentityStore.systemKeyAndChain(context, chosen) ?: return@runSeam systemFailure(NOT_ALLOWED, "This app may not use that certificate", label)
        writeRecord(label, JSONObject().put("systemAlias", chosen).put("hasCertificate", true).put("hardware", false).put("hosts", JSONArray(hosts)))
        systemResult("ok", label, alias = chosen, subject = pair.second.first().subjectX500Principal.name)
      }
    }
    val isProject = decision == AstryxSystemIdentityPolicy.Decision.PROJECT_WITH_CONSENT
    val choose = {
      StorageSpace.execute {
        // No picker for an alias this namespace adopted before, for hosts it was consented for (a project) or any hosts
        // (the app's runtime), and still granted to the app (KeyChain blocks: off main).
        val consented = if (wanted != null) AstryxIdentityStore.adoptedHosts(context, ns, wanted) else emptyList()
        if (wanted != null && AstryxSystemIdentityPolicy.silentAllowed(!isProject, consented, hosts) && AstryxIdentityStore.systemKeyAndChain(context, wanted) != null) {
          adopt(wanted)
        } else {
          pick(label, wanted, hosts, promise, adopt)
        }
      }
    }
    if (!isProject) return choose()
    // A project: the Preview policy's consent (the `Astryx: <who> wants to …` sheet; the answer remembered under
    // `client-identity` for this exact host set, a refusal reported to the host as onPreviewCapabilityDenied), as
    // bindToHosts. No policy registered: refused (a device certificate never goes to a project without consent).
    if (AstryxPlatformRegistry.capabilityPolicy() == null) {
      return promise.resolve(systemFailure(NOT_ALLOWED, "No consent policy: a Preview project may not use the device's certificates", label))
    }
    val consent =
        ConsentRequest(
            detail = "It will present a certificate from this device to ${hosts.joinToString(", ") { sheetName(it) }}.",
            rememberKey = AstryxIdentityStore.consentKey(hosts, system = true),
            action = "use a certificate from this device with these sites",
        )
    gated(ask = true, request = consent, refused = { message -> promise.resolve(systemFailure(NOT_ALLOWED, message, label)) }) { choose() }
  }

  /** The system picker, on the activity in front; none (the app in the background): no-activity. */
  private fun pick(label: String, wanted: String?, hosts: List<String>, promise: AstryxSeamPromise<AstryxClientIdentitySeamIdentitySystemResult>, adopt: (String) -> Unit) {
    // The activity in front (resumed: AstryxActivities); a Preview project's runtime has no current activity of its own,
    // and a paused one (the app in the background) shows no system dialog.
    val activity = AstryxActivities.front() ?: return promise.resolve(systemFailure("no-activity", "No screen to show the certificate picker on", label))
    val cancelled = { promise.resolve(systemResult("cancelled", label)) }
    activity.runOnUiThread {
      try {
        android.security.KeyChain.choosePrivateKeyAlias(activity, { chosen -> if (chosen.isNullOrEmpty()) cancelled() else adopt(chosen) }, arrayOf("RSA", "EC"), null, hosts.first(), -1, wanted)
      } catch (error: Exception) {
        promise.resolve(systemFailure("error", error.javaClass.simpleName, label))
      }
    }
  }

  internal companion object {
    const val MODULE_VERSION = 1
    const val NOT_ALLOWED = "not-allowed"

    /** A project-supplied name as a sheet shows it: control characters, line breaks and quotes become spaces (never shortened). */
    fun sheetName(name: String) = name.replace(Regex("[\\p{Cntrl}\\u2028\\u2029\"“”„«»]+"), " ").trim()
  }
}

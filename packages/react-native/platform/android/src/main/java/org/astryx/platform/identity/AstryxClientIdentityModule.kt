// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxClientIdentity on Android, React Native's Turbo Native Module
// (src/specs/NativeAstryxClientIdentity.ts has the contract). The work lives in AstryxClientIdentityWork
// (AstryxClientIdentityWork.kt, behind the native seam, no React Native type); this module turns React Native's maps
// into its records, forwards, and answers with the same maps.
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
// The namespace is the calling runtime's (StorageNamespace.of): `app` in the app's runtime, the project's in a Preview
// project's (project runtimes include the app's autolinked packages, this module too), so each project's keys are its
// own. Every call runs on the storage thread.
package org.astryx.platform.identity

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableMap
import com.facebook.react.bridge.WritableNativeArray
import org.astryx.platform.AstryxReactModuleHost
import org.astryx.platform.NativeAstryxClientIdentitySpec
import org.astryx.platform.SeamGlue
import org.astryx.platform.booleanOrNull
import org.astryx.platform.seam.AstryxClientIdentitySeamIdentityAltName
import org.astryx.platform.seam.AstryxClientIdentitySeamIdentityCsrRequest
import org.astryx.platform.seam.AstryxClientIdentitySeamIdentityHostsRequest
import org.astryx.platform.seam.AstryxClientIdentitySeamIdentityInfo
import org.astryx.platform.seam.AstryxClientIdentitySeamIdentityInfoRequest
import org.astryx.platform.seam.AstryxClientIdentitySeamIdentityKeyRequest
import org.astryx.platform.seam.AstryxClientIdentitySeamIdentityListRequest
import org.astryx.platform.seam.AstryxClientIdentitySeamIdentityNameField
import org.astryx.platform.seam.AstryxClientIdentitySeamIdentitySignRequest
import org.astryx.platform.seam.AstryxClientIdentitySeamIdentityStoreRequest
import org.astryx.platform.seam.AstryxClientIdentitySeamIdentitySystemRequest
import org.astryx.platform.seam.AstryxClientIdentitySeamIdentityWriteResult
import org.astryx.platform.storage.string
import org.astryx.platform.seam.AstryxClientIdentityModule as ClientIdentitySeam

/** Public: the React Native module `AstryxClientIdentity`, created by name through the package; its contract is the JavaScript spec. */
public class AstryxClientIdentityModule(reactContext: ReactApplicationContext) : NativeAstryxClientIdentitySpec(reactContext) {
  override fun getName(): String = NAME

  /** The module's work, behind its native seam (AstryxClientIdentityWork): over this module's runtime and namespace. */
  internal val seam: ClientIdentitySeam = AstryxClientIdentityWork(AstryxReactModuleHost(reactContext))

  override fun getTypedExportedConstants(): Map<String, Any> {
    val constants = seam.constants()
    return mapOf("version" to constants.version.toInt(), "simulator" to (constants.simulator ?: false))
  }

  private fun strings(request: ReadableMap, key: String): List<String> =
      request.getArray(key)?.let { list -> (0 until list.size()).mapNotNull { list.getString(it) } } ?: emptyList()

  private fun pairs(request: ReadableMap, key: String): List<Pair<String, String>>? =
      request.getArray(key)?.let { list -> (0 until list.size()).mapNotNull { list.getMap(it) }.map { (it.string("type") ?: "") to (it.string("value") ?: "") } }

  private fun encodeWrite(r: AstryxClientIdentitySeamIdentityWriteResult): WritableMap =
      Arguments.createMap().apply {
        putString("status", r.status)
        putString("reason", r.reason)
        putString("message", r.message)
      }

  private fun encodeInfo(info: AstryxClientIdentitySeamIdentityInfo): WritableMap =
      Arguments.createMap().apply {
        putString("label", info.label)
        putBoolean("hasCertificate", info.hasCertificate)
        putBoolean("hardware", info.hardware)
        putString("subject", info.subject)
        putDouble("notBefore", info.notBefore)
        putDouble("notAfter", info.notAfter)
        putString("sha256", info.sha256)
        putArray("hosts", WritableNativeArray().apply { info.hosts.forEach { pushString(it) } })
        putBoolean("system", info.system ?: false)
      }

  override fun createKey(request: ReadableMap, promise: Promise): Unit =
      seam.createKey(
          AstryxClientIdentitySeamIdentityKeyRequest(label = request.string("label") ?: "", allowSoftware = request.booleanOrNull("allowSoftware")),
          SeamGlue.resultPromise(promise) { r ->
            Arguments.createMap().apply {
              putString("status", r.status)
              putString("reason", r.reason)
              putString("message", r.message)
              putString("label", r.label)
              putString("publicKey", r.publicKey)
              putBoolean("hardware", r.hardware)
              r.simulator?.let { putBoolean("simulator", it) }
            }
          })

  override fun createCsr(request: ReadableMap, promise: Promise): Unit =
      seam.createCsr(
          AstryxClientIdentitySeamIdentityCsrRequest(
              label = request.string("label") ?: "",
              subject = pairs(request, "subject").orEmpty().map { AstryxClientIdentitySeamIdentityNameField(type = it.first, value = it.second) },
              altNames = pairs(request, "altNames")?.map { AstryxClientIdentitySeamIdentityAltName(type = it.first, value = it.second) },
          ),
          SeamGlue.resultPromise(promise) { r ->
            Arguments.createMap().apply {
              putString("status", r.status)
              putString("reason", r.reason)
              putString("message", r.message)
              putString("csr", r.csr)
            }
          })

  override fun sign(request: ReadableMap, promise: Promise): Unit =
      seam.sign(
          AstryxClientIdentitySeamIdentitySignRequest(label = request.string("label") ?: "", data = request.string("data") ?: "", input = request.string("input")),
          SeamGlue.resultPromise(promise) { r ->
            Arguments.createMap().apply {
              putString("status", r.status)
              putString("reason", r.reason)
              putString("message", r.message)
              putString("signature", r.signature)
            }
          })

  override fun storeCertificate(request: ReadableMap, promise: Promise): Unit =
      seam.storeCertificate(AstryxClientIdentitySeamIdentityStoreRequest(label = request.string("label") ?: "", certificates = strings(request, "certificates")), SeamGlue.resultPromise(promise) { encodeWrite(it) })

  override fun getInfo(request: ReadableMap, promise: Promise): Unit =
      seam.getInfo(
          AstryxClientIdentitySeamIdentityInfoRequest(label = request.string("label") ?: ""),
          SeamGlue.resultPromise(promise) { r ->
            Arguments.createMap().apply {
              putString("status", r.status)
              putString("reason", r.reason)
              putString("message", r.message)
              putMap("info", encodeInfo(r.info))
            }
          })

  override fun list(request: ReadableMap, promise: Promise): Unit =
      seam.list(
          AstryxClientIdentitySeamIdentityListRequest(detail = request.booleanOrNull("detail")),
          SeamGlue.resultPromise(promise) { r ->
            Arguments.createMap().apply {
              putString("status", r.status)
              putString("reason", r.reason)
              putString("message", r.message)
              putArray("identities", WritableNativeArray().apply { r.identities.forEach { pushMap(encodeInfo(it)) } })
              putString("namespace", r.namespaceField)
            }
          })

  override fun bindToHosts(request: ReadableMap, promise: Promise): Unit =
      seam.bindToHosts(AstryxClientIdentitySeamIdentityHostsRequest(label = request.string("label") ?: "", hosts = strings(request, "hosts")), SeamGlue.resultPromise(promise) { encodeWrite(it) })

  override fun remove(request: ReadableMap, promise: Promise): Unit =
      seam.remove(AstryxClientIdentitySeamIdentityInfoRequest(label = request.string("label") ?: ""), SeamGlue.resultPromise(promise) { encodeWrite(it) })

  override fun useSystemIdentity(request: ReadableMap, promise: Promise): Unit =
      seam.useSystemIdentity(
          AstryxClientIdentitySeamIdentitySystemRequest(label = request.string("label") ?: "", hosts = strings(request, "hosts"), alias = request.string("alias")),
          SeamGlue.resultPromise(promise) { r ->
            Arguments.createMap().apply {
              putString("status", r.status)
              putString("reason", r.reason)
              putString("message", r.message)
              putString("label", r.label)
              putString("alias", r.alias)
              putString("subject", r.subject)
            }
          })

  internal companion object {
    const val MODULE_VERSION = AstryxClientIdentityWork.MODULE_VERSION
    const val NAME = "AstryxClientIdentity"
  }
}

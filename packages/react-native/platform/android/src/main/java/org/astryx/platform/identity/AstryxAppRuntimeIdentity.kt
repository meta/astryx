// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The app's own runtime (namespace `app`) presenting a client identity on Android — the
// twin of ios/identity/AstryxAppRuntimeIdentity.mm. Off unless the app overrides the bool resource
//
//   <bool name="astryx_app_runtime_identity">true</bool>
//
// in its own res/values (core's default is false); nothing in JavaScript can turn it on. iOS reads the Info.plist key
// `AstryxAppRuntimeClientIdentity` (Bool); the config plugin writes both. While it is false the provider below is
// disabled in the manifest, so it is never instantiated (no start-up cost in an app that does not opt in).
//
// - Binding: AstryxClientIdentity.bindToHosts refuses `app` with `not-presentable` unless enabled (servesNamespace); the host
//   rules are a project's (AstryxIdentityStore.validateHosts, the public suffix list).
// - Presenting: AstryxAppRuntimeIdentityInitializer (a manifest provider, created before Application.onCreate and
//   before any React runtime) turns the identity on in React Native's one composite OkHttpClient factory
//   (network/AstryxAppClientFactory.kt, shared with the plain-http rule): React Native's own client builder (its cache
//   and cookie jar container, as usual) with the `app` namespace's TLS client identities
//   (AstryxIdentityKeyManager: a certificate only to a host bound with bindToHosts). The app's NetworkingModule, and
//   anything else that asks OkHttpClientProvider, uses it; Preview projects keep their own clients
//   (AstryxProjectNetworking.client); a project WebSocket on a thread not recorded as the project's gets no identity. An
//   app that installs its own OkHttpClient factory replaces this one.
// - Identity changes: the clients made here are tracked like a project's, so a binding change drops pooled connections.
// - AstryxFiles downloads present the namespace's identity for a bound host, the app's when enabled
//   (AstryxProjectNetworking.downloadClient), as on iOS.
// - Not covered (as on iOS): the app runtime's WebSockets present no identity.
package org.astryx.platform.identity

import android.content.ContentProvider
import android.content.ContentValues
import android.content.Context
import android.database.Cursor
import android.net.Uri
import android.os.Build
import org.astryx.platform.network.AstryxAppClientFactory
import org.astryx.platform.storage.StorageNamespace

internal object AstryxAppRuntimeIdentity {
  @Volatile private var enabled: Boolean? = null

  /** Whether the app overrides `astryx_app_runtime_identity` to true; read once. */
  fun isEnabled(context: Context): Boolean {
    enabled?.let { return it }
    val value = runCatching { context.applicationContext.resources.getBoolean(org.astryx.platform.R.bool.astryx_app_runtime_identity) }.getOrDefault(false)
    return value.also { enabled = it }
  }

  /** Whether runtimes of `namespace` present client identities: every project; `app` only when enabled. */
  fun servesNamespace(context: Context, namespace: String): Boolean =
      namespace.isNotEmpty() && (namespace != StorageNamespace.APP || isEnabled(context))

  /**
   * Turns the `app` identities on in React Native's one composite client factory (AstryxAppClientFactory, shared with
   * the plain-http rule) when enabled; the provider calls it once.
   */
  fun install(context: Context) {
    if (isEnabled(context)) AstryxAppClientFactory.enableAppIdentity(context)
  }

  /**
   * An emulator (`no-secure-hardware` and `simulator: true` on createKey results only here; on a device a software key
   * is an ordinary `error`, as iOS does outside the Simulator).
   */
  val isEmulator: Boolean by lazy { isEmulatorFrom(systemProperty("ro.kernel.qemu"), systemProperty("ro.boot.qemu"), Build.HARDWARE) }

  /**
   * The rule, from what an app or a ROM cannot set at run time: the kernel's qemu property (`ro.kernel.qemu` or
   * `ro.boot.qemu` = 1, read-only properties the emulator's boot sets) AND the emulator's hardware (`ranchu` or
   * `goldfish`). Build.FINGERPRINT/PRODUCT/MODEL are not used: a ROM can make them say anything, and `simulator: true`
   * (which lets a sign-in skip its certificate step) must not be claimable on a device. (b6baf214's review fix.)
   */
  internal fun isEmulatorFrom(kernelQemu: String?, bootQemu: String?, hardware: String?): Boolean =
      (kernelQemu == "1" || bootQemu == "1") && (hardware == "ranchu" || hardware == "goldfish")

  /** A read-only system property (android.os.SystemProperties, by reflection), or null. */
  private fun systemProperty(name: String): String? =
      runCatching { Class.forName("android.os.SystemProperties").getMethod("get", String::class.java).invoke(null, name) as? String }.getOrNull()?.takeIf { it.isNotEmpty() }
}

/**
 * Created by the system before Application.onCreate: installs the app-runtime identity client when declared.
 *
 * Public: a manifest component (a ContentProvider the system instantiates by name before Application.onCreate).
 */
public class AstryxAppRuntimeIdentityInitializer : ContentProvider() {
  override fun onCreate(): Boolean {
    context?.let { AstryxAppRuntimeIdentity.install(it) }
    return true
  }

  override fun query(uri: Uri, projection: Array<out String>?, selection: String?, selectionArgs: Array<out String>?, sortOrder: String?): Cursor? = null

  override fun getType(uri: Uri): String? = null

  override fun insert(uri: Uri, values: ContentValues?): Uri? = null

  override fun delete(uri: Uri, selection: String?, selectionArgs: Array<out String>?): Int = 0

  override fun update(uri: Uri, values: ContentValues?, selection: String?, selectionArgs: Array<out String>?): Int = 0
}

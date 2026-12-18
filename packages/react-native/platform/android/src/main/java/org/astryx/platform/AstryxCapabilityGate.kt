// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The project boundary's seam in core (W2b): the gate every module calls before it does
// something a namespaced runtime may not be allowed to do. The capability tokens and what a consent request adds live in
// AstryxProjectCapability.kt, with no engine type. The policy itself (the table, the sheet, remembered answers) is
// whatever AstryxPlatformRegistry holds as CAPABILITY_POLICY — the embedder's when it is linked; none registered
// means everything is allowed. The app's own runtime is never gated.
package org.astryx.platform

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.ThemedReactContext
import org.astryx.platform.storage.StorageNamespace

/** The gate modules call (core, web, camera, preview): the registry's policy decides. */
internal object AstryxCapabilityGate {
  /**
   * Before a module does something under [capability] for the runtime of [context]: exactly one of [proceed] or [deny]
   * runs, once (on the main thread when a policy decides; at once for the app's runtime or with no policy).
   */
  fun check(context: ReactContext, capability: ProjectCapability, proceed: () -> Unit, deny: (ProjectDenial) -> Unit, request: ConsentRequest = ConsentRequest(), ask: Boolean = true) {
    // A view's ThemedReactContext is not the runtime's registered context: its ReactApplicationContext is.
    val runtime = (context as? ThemedReactContext)?.reactApplicationContext ?: context
    val namespace = StorageNamespace.of(runtime)
    if (namespace == StorageNamespace.APP) return proceed()
    val policy = AstryxPlatformRegistry.capabilityPolicy() ?: return proceed()
    policy.check(runtime, capability.token, namespace, request, ask, proceed) { blocked -> deny(if (blocked) ProjectDenial.BLOCKED else ProjectDenial.CONSENT_REFUSED) }
  }

  /** Whether [namespace] may use [capability] now without being asked: the app, no policy, allowed, or already granted. */
  fun permitsWithoutAsking(namespace: String, capability: ProjectCapability): Boolean {
    if (namespace == StorageNamespace.APP) return true
    val policy = AstryxPlatformRegistry.capabilityPolicy() ?: return true
    return policy.permitsWithoutAsking(capability.token, namespace)
  }

  /** The same for a consent remembered under [rememberKey] (bindToHosts' and useSystemIdentity's host sets). */
  fun permitsWithoutAsking(namespace: String, capability: ProjectCapability, rememberKey: String): Boolean {
    if (namespace == StorageNamespace.APP) return true
    val policy = AstryxPlatformRegistry.capabilityPolicy() ?: return true
    return policy.permitsWithoutAsking(capability.token, namespace, rememberKey)
  }

  /** Reports a refusal a native path decided itself (the host fires its capability-denied event). */
  fun reportDenied(namespace: String, capability: ProjectCapability, reason: ProjectDenial) {
    if (namespace == StorageNamespace.APP) return
    AstryxPlatformRegistry.capabilityPolicy()?.reportDenied(capability.token, namespace, reason == ProjectDenial.BLOCKED)
  }

  /** A module's reason for a block (`origin-not-trusted` or `not-allowed`). */
  fun blockReason(namespace: String, capability: ProjectCapability): String =
      AstryxPlatformRegistry.capabilityPolicy()?.blockReason(capability.token, namespace) ?: "not-allowed"

  /** A project-supplied name as a sheet shows it: control characters, line breaks and quotes become spaces (never shortened). */
  fun sheetName(name: String) = name.replace(Regex("[\\p{Cntrl}\\u2028\\u2029\"“”„«»]+"), " ").trim()

  /** What a refused call resolves: `{status: 'error', reason: 'not-allowed', message}`. */
  fun notAllowed(capability: ProjectCapability, reason: ProjectDenial): WritableMap =
      Arguments.createMap().apply {
        putString("status", "error")
        putString("reason", "not-allowed")
        putString("message", notAllowedMessage(capability, reason))
      }
}

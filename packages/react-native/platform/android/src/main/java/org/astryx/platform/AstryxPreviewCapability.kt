// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The Preview boundary's vocabulary, with no engine type: the capability tokens, what
// the boundary decides, why a call was denied, what a consent request adds to the sheet, and the message a refused call
// carries. The gate that applies them to a React Native runtime is AstryxCapabilityGate.kt; a module's engine-neutral
// work asks its AstryxModuleHost (`checkCapability`).
package org.astryx.platform

/** The Preview boundary's capabilities (the same tokens as the JavaScript `PreviewCapability`, iOS and the engine). */
internal enum class PreviewCapability(val token: String, val action: String) {
  STORAGE("storage", "store data"),
  SECURE_STORAGE("secure-storage", "store secrets"),
  FILES("files", "use files"),
  NETWORK("network", "use the network"),
  WEB_VIEW("web-view", "show web pages"),
  PDF("pdf", "show PDF documents"),
  MEDIA("media", "play audio and video"),
  HAPTICS("haptics", "use haptics"),
  CLIPBOARD_WRITE("clipboard-write", "copy to the clipboard"),
  CLIPBOARD_READ("clipboard-read", "read what you copied"),
  CAMERA("camera", "use the camera"),
  CLIENT_IDENTITY("client-identity", "create a device certificate key"),
  SIGN_IN("sign-in", "sign you in"),
  LINKING("linking", "open links"),
  TIMERS("timers", "use timers"),
  UI("ui", "show views");

  companion object {
    fun of(token: String?): PreviewCapability? = entries.firstOrNull { it.token == token }
  }
}

/** What the boundary does with a capability. */
internal enum class PreviewCapabilityDecision(val token: String) {
  ALLOW("allow"),
  CONSENT("consent"),
  BLOCK("block");

  companion object {
    fun of(token: String?): PreviewCapabilityDecision? = entries.firstOrNull { it.token == token }
  }
}

/** Why a call was denied (`onPreviewCapabilityDenied`'s `reason`). */
internal enum class PreviewDenial(val token: String) {
  BLOCKED("blocked"),
  CONSENT_REFUSED("consent-refused"),
}

/**
 * What one consent request adds to the sheet.
 *
 * Public: a [CapabilityPolicy] registered on [AstryxPlatformRegistry] receives it in [CapabilityPolicy.check]; only the
 * platform's modules build one (the constructor and `copy` are internal).
 */
@ConsistentCopyVisibility
public data class ConsentRequest internal constructor(
    /** A line the sheet adds (a sign-in's destination and callback, the hosts a key is presented to). */
    public val detail: String? = null,
    /** Asks every time, even when an answer is remembered or the origin is trusted (a stateless sign-in). */
    public val alwaysAsk: Boolean = false,
    /**
     * For a sign-in: the destination origin a grant is bound to (signInGrantOrigin; the namespace is added; null or empty:
     * no grant is taken or recorded). A stateful
     * flight's Allow records a grant for one more flight to that origin within 10 minutes, whatever its callback (a
     * stateless certificate flight included), when that flight names the same client or none; one grant per origin;
     * memory only (policy draft 11 §5).
     */
    public val grantKey: String? = null,
    /** The flight's canonical client (null: it names none). */
    public val grantClient: String? = null,
    /** The client is present but not one canonical id: asks, and neither rides nor records a grant. */
    public val grantClientAmbiguous: Boolean = false,
    /**
     * A sign-in that declares its one stateless follow-up (AstryxAuthSession version 5): it neither rides nor records a
     * ten-minute consent grant, whatever [grantKey] says; the web package's follow-up grant, bound to the
     * declared destination, is the only thing its Allow covers beyond itself.
     */
    public val declaresFollowUp: Boolean = false,
    /** What the answer is remembered under instead of the capability (`bindToHosts`: that exact host set). */
    public val rememberKey: String? = null,
    /** The sheet's action when it is not the capability's own (`bindToHosts`: "use its device certificate with these sites"). */
    public val action: String? = null,
)

/** The message a refused call carries (`reason: 'not-allowed'`): blocked by the policy, or refused by the person. */
internal fun notAllowedMessage(capability: PreviewCapability, reason: PreviewDenial): String =
    if (reason == PreviewDenial.BLOCKED) "This Preview project may not ${capability.action}." else "The person did not allow this Preview project to ${capability.action}."

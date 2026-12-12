// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxAuthSession version 5's follow-up grant on Android, as iOS's
// AstryxFollowUpGrants
// (preview/ios/AstryxPreviewConsent.mm): a Preview project's sign-in that declares its one stateless follow-up asks one
// consent naming both steps (AstryxCapabilityGate, sign-in); its Allow — or the policy's allow without a sheet (a trusted
// origin) — holds a grant for that namespace, the origin recorded for it (AstryxRequestOrigin), the follow-up's callback
// host and its destination prefix. The grant is armed only when the first sign-in succeeds and lasts 20 seconds on the
// monotonic clock; the matching stateless start (same namespace and recorded origin, that callback host, a URL under the
// prefix by the one strict reader, AstryxAuthSessionModule.readStrict / underPrefix) uses it instead of asking again.
// An armed grant is single-use whether it matched or not (any start of that namespace takes it); a failed or cancelled
// first sign-in clears it, as does the namespace clearer. Never persisted, never a remembered answer, and never decision
// the ten-minute consent grant (a flight that declares a follow-up records none; ConsentRequest.declaresFollowUp).
//
// Kept free of Android types (the caller passes SystemClock.elapsedRealtime()) so the JVM tests cover it.
package org.astryx.platform.web

/** A follow-up destination as the strict reader read it, narrowed to https and a named host (iOS AstryxAuthParseHTTPSLocation). */
internal data class FollowUpLocation(val host: String, val port: Int, val path: String, val url: String) {
  /** `host[:port]`, the port only when it is not https's 443 (what the consent sheet names). */
  val shown: String
    get() = if (port != 443) "$host:$port" else host
}

/** One namespace's follow-up grant: what it binds, and when it stops (null until the first sign-in succeeds). */
internal data class FollowUpGrant(val origin: String, val host: String, val prefix: String, val armedUntil: Long? = null)

internal object AstryxFollowUpGrants {
  /** How long an armed grant waits for its follow-up (iOS kAstryxFollowUpGrantSeconds). */
  const val LIFETIME_MS = 20_000L

  private val grants = HashMap<String, FollowUpGrant>()

  /** `followUpURL` read strictly, https with a named host (no IP), its query and fragment dropped; null when refused. */
  @JvmStatic
  fun parseLocation(text: String): FollowUpLocation? {
    val url = AstryxAuthSessionModule.readStrict(text) ?: return null
    if (url.scheme != "https" || AstryxAuthSessionModule.numericHost(url.host)) return null
    val port = if (url.port > 0) url.port else 443
    val canonical = if (port == 443) "https://${url.host}${url.path}" else "https://${url.host}:$port${url.path}"
    return FollowUpLocation(url.host, port, url.path, canonical)
  }

  /**
   * Holds the grant a declaring flight's consent gives (unarmed; it replaces any earlier one). No recorded origin, no
   * grant: the follow-up then asks (iOS holds only with a recorded origin too).
   */
  @JvmStatic
  fun hold(namespace: String, origin: String?, host: String, location: FollowUpLocation): Boolean {
    if (origin.isNullOrEmpty()) {
      clear(namespace)
      return false
    }
    synchronized(grants) { grants[namespace] = FollowUpGrant(origin, host.lowercase(), location.url) }
    return true
  }

  /** The declaring flight settled: a success arms its grant for [LIFETIME_MS] from [now]; anything else clears it. */
  @JvmStatic
  fun settled(namespace: String, succeeded: Boolean, now: Long) {
    synchronized(grants) {
      val grant = grants[namespace] ?: return
      if (!succeeded) grants.remove(namespace)
      else if (grant.armedUntil == null) grants[namespace] = grant.copy(armedUntil = now + LIFETIME_MS)
    }
  }

  /**
   * Takes the namespace's armed grant (removed: single-use, whether the start it is taken for matches or not); an
   * unarmed one (its sign-in still in flight) stays. Every start of the namespace calls this first.
   */
  @JvmStatic
  fun take(namespace: String): FollowUpGrant? =
      synchronized(grants) { grants[namespace]?.takeIf { it.armedUntil != null }?.also { grants.remove(namespace) } }

  /**
   * Whether a stateless start ([host], [url]) from a runtime whose recorded origin is [origin] is the follow-up [grant]
   * covers at [now]: armed and in time, the same callback host, the same recorded origin, and the URL under the
   * destination prefix (same scheme, host and port; the path at a segment boundary; read strictly).
   */
  @JvmStatic
  fun matches(grant: FollowUpGrant, host: String?, url: String, origin: String?, now: Long, blocked: Boolean = false): Boolean {
    // The policy stays final: a sign-in the app blocks now (an override changed inside the window) is not opened by it.
    if (blocked) return false
    val until = grant.armedUntil ?: return false
    if (now >= until) return false
    if (host.isNullOrEmpty() || host.lowercase() != grant.host) return false
    if (origin.isNullOrEmpty() || origin != grant.origin) return false
    val read = AstryxAuthSessionModule.readStrict(url) ?: return false
    return AstryxAuthSessionModule.underPrefix(read, grant.prefix)
  }

  /** [take] then [matches]: the grant is used up either way. */
  @JvmStatic
  fun consume(namespace: String, host: String?, url: String, origin: String?, now: Long): Boolean = take(namespace)?.let { matches(it, host, url, origin, now) } == true

  /** Drops the namespace's grant, armed or not (a declaring flight refused or replaced, the namespace cleared). */
  @JvmStatic
  fun clear(namespace: String) {
    synchronized(grants) { grants.remove(namespace) }
  }

  /** The namespace's grant, for tests. */
  internal fun peek(namespace: String): FollowUpGrant? = synchronized(grants) { grants[namespace] }
}

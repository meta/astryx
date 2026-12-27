// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The web view's navigation and client-certificate rules as pure functions (JVM-tested;
// AstryxWebViewManager.kt applies them), in the order iOS's AstryxWebView.mm applies its own.
package org.astryx.platform.web

internal object AstryxWebNavigation {
  enum class Step {
    /** Load it in the view. */
    ALLOW,
    /** Cancel and say nothing (a page's own non-web navigation, or a subframe the cleartext rule refuses). */
    CANCEL,
    /** Cancel and report it as `scheme` (a person's link to a scheme outside allowedExternalSchemes). */
    BLOCK_SCHEME,
    /** Cancel and report it as `pin` (a main-frame navigation outside the pin). */
    BLOCK_PIN,
    /** Cancel and hand it to openExternal (externalNavigation then allows, reports or blocks it). */
    OPEN_EXTERNAL,
    /** Cancel and answer onWebError `invalid-url` (a main-frame plain-http load to the internet, staying in the view). */
    CLEARTEXT_REFUSED,
  }

  /**
   * One navigation's step, in iOS's order: a non-web scheme (a person's link opens outside when allowed, else reported;
   * a page's own is dropped) → the pin → a person's link to an origin the view does not allow, handed outside (the
   * system browser or the project's Linking gate, which may open http) → the cleartext rule, only for what stays in the
   * view. So a person's `http://` link to another origin is opened outside (or reported), never silently dropped.
   */
  fun decide(
      scheme: String,
      mainFrame: Boolean,
      gesture: Boolean,
      pinned: Boolean,
      underPin: Boolean,
      allowed: Boolean,
      schemeAllowed: Boolean,
      localHost: Boolean,
  ): Step {
    val web = scheme == "http" || scheme == "https"
    val internal = scheme == "about" || scheme == "data" || scheme == "blob"
    if (!web && !internal) {
      if (!(mainFrame && gesture)) return Step.CANCEL
      return if (schemeAllowed) Step.OPEN_EXTERNAL else Step.BLOCK_SCHEME
    }
    if (pinned && mainFrame && !(web && underPin)) return Step.BLOCK_PIN
    if (mainFrame && gesture && web && !allowed) return Step.OPEN_EXTERNAL
    if (scheme == "http" && !localHost) return if (mainFrame) Step.CLEARTEXT_REFUSED else Step.CANCEL
    return Step.ALLOW
  }

  /** `https://host` (port 443 or none) or `https://host:port`: a client-certificate request's origin (TLS: https). */
  fun requestOrigin(host: String?, port: Int): String? {
    val name = host?.lowercase()?.takeIf { it.isNotEmpty() } ?: return null
    return if (port == -1 || port == 443) "https://$name" else "https://$name:$port"
  }

  /**
   * Which client certificate a web view presents to a client-certificate request (as iOS's AstryxWebViewIdentityNamespace
   * plus its pinned-origin check): a namespaced runtime's view, none on Android (WebView remembers a client-certificate
   * answer per host for the whole process, across profiles, and a page's redirect hops reach the network without
   * shouldInterceptRequest, measured on an emulator: a project's view can only be kept from another namespace's
   * certificate by presenting none); the app's own view, `app` only when its runtime presents certificates ([appPresents];
   * never in the open package, whose app runtime presents none) and only to the view's pinned origin itself (a subresource or iframe on another host gets nothing; no pin, nothing),
   * and only while no project's web view exists (AstryxClientCertScopes.answer, as iOS's "no embedder alive").
   */
  fun identityNamespace(namespace: String, appNamespace: String, appPresents: Boolean, pinnedOrigin: String?, requestOrigin: String?): String? {
    if (namespace != appNamespace) return null
    if (!appPresents || pinnedOrigin == null || requestOrigin == null) return null
    return if (requestOrigin == pinnedOrigin) appNamespace else null
  }

  /**
   * A view's presentation scope for one host: who answers its client-certificate request there (a project's namespace;
   * `app` for the app's view presenting to its pinned origin; `<namespace>:none` for a view that presents nothing).
   */
  fun presentationScope(namespace: String, appNamespace: String, appPresents: Boolean, pinnedOrigin: String?, requestOrigin: String?): String =
      identityNamespace(namespace, appNamespace, appPresents, pinnedOrigin, requestOrigin) ?: "$namespace:none"

  /** `host:port` of an https URL (port 443 when none), the key WebView remembers a client-certificate answer under. */
  fun answerKey(scheme: String?, host: String?, port: Int): String? {
    if (scheme?.lowercase() != "https") return null
    val name = host?.lowercase()?.takeIf { it.isNotEmpty() } ?: return null
    return "$name:${if (port == -1) 443 else port}"
  }
}

/**
 * WebView's client-certificate answers, serialised per scope (JVM-tested). WebView remembers a `proceed` or `cancel`
 * per host and port for every WebView in the process, across profiles, and answers later handshakes from it without
 * asking (measured on an emulator: project B, in its own profile, was served project A's certificate). So, per https
 * host and port, at most one presentation scope uses the table at a time:
 * - a request under scope S2 while S1 ≠ S2 has a request in flight there (started, not yet answered) waits until S1's
 *   answer is recorded; when S1 has an answer recorded, the remembered answers are cleared (WebView's
 *   clearClientCertPreferences, awaited) before S2's request goes out, so S2 is asked and gets its own answer;
 * - a handshake that asks while another scope has a request in flight there is answered `cancel` (no certificate), never
 *   `proceed`: a request that reached the network some other way (a retry, a preconnect) cannot hand its answer to the
 *   other scope, whose request then goes without a certificate (fail closed);
 * - a wait or a clear that does not finish in time refuses the request (fail closed).
 * A request whose scope already has the answer recorded goes out at once (no handshake will ask).
 */
internal class AstryxClientCertScopes(private val now: () -> Long = System::currentTimeMillis) {
  companion object {
    /** The process's one table, as WebView's. */
    val SHARED = AstryxClientCertScopes()
  }

  /**
   * Whether a certificate could be presented at a `host:port` key (some namespace bound an identity to the host). Only
   * such keys are serialised: elsewhere every answer is `cancel`, so there is nothing to leak and nothing to wait for.
   */
  @Volatile var presentable: (key: String) -> Boolean = { true }

  private var projectViews = 0
  private var proceeded = false
  @Volatile private var clearing: java.util.concurrent.CountDownLatch? = null

  /**
   * A namespaced runtime's web view was created (main thread, before its first load): from now on no handshake is answered
   * `proceed`, and when one was, WebView's remembered answers are cleared ([clear], which calls its argument when
   * WebView reports the clear done); a project view loads nothing and its requests wait ([awaitClear]) until then.
   */
  fun projectViewOpened(clear: (done: () -> Unit) -> Unit) =
      synchronized(lock) {
        projectViews += 1
        if (proceeded) {
          val latch = java.util.concurrent.CountDownLatch(1)
          clearing = latch
          forget()
          clear { latch.countDown() }
        }
      }

  /** Whether no clear started by [projectViewOpened] is pending (waits at most [timeoutMs]; false: refuse, fail closed). */
  fun awaitClear(timeoutMs: Long): Boolean = clearing?.await(timeoutMs, java.util.concurrent.TimeUnit.MILLISECONDS) ?: true

  /** Runs [then] once no clear is pending ([onDone] posts it; immediately when none is). */
  fun whenCleared(onDone: (Runnable) -> Unit, then: Runnable) {
    val latch = clearing
    if (latch == null || latch.count == 0L) return then.run()
    Thread { if (latch.await(2, java.util.concurrent.TimeUnit.SECONDS)) onDone(then) }.apply { name = "astryx-web-clear-wait" }.start()
  }

  /** A project's web view went; with none left the app's views present again, asked afresh ([clear]). */
  fun projectViewClosed(clear: () -> Unit) =
      synchronized(lock) {
        projectViews = maxOf(0, projectViews - 1)
        if (projectViews == 0 && answered.isNotEmpty()) {
          clear()
          forget()
        }
      }

  private fun forget() {
    answered.clear()
    inFlight.clear()
    proceeded = false
    lock.notifyAll()
  }

  enum class Gate {
    /** Send the request. */
    GO,
    /** Clear WebView's remembered answers, then call [cleared] and send it. */
    CLEAR,
    /** Refuse it: another scope's request did not finish in time. */
    REFUSE,
  }

  private val lock = Object()
  private val answered = HashMap<String, String>()
  private val inFlight = HashMap<String, HashMap<String, Long>>()

  /** At most how long a request counts as in flight with no answer (a handshake never asked: a cached response). */
  private val flightMs = 5_000L

  /** Before a request for [key] in [scope] (its thread may block for at most [waitMs]). */
  fun beforeRequest(key: String, scope: String, waitMs: Long): Gate {
    if (!presentable(key)) return Gate.GO
    return synchronized(lock) {
        val deadline = now() + waitMs
        while (othersInFlight(key, scope)) {
          val left = deadline - now()
          if (left <= 0) return Gate.REFUSE
          lock.wait(left)
        }
        val recorded = answered[key]
        if (recorded != null && recorded != scope) return Gate.CLEAR
        if (recorded == null) register(key, scope)
        Gate.GO
      }
  }

  /** After WebView's remembered answers were cleared for a request in [scope] for [key]. */
  fun cleared(key: String, scope: String) =
      synchronized(lock) {
        forget()
        register(key, scope)
      }

  /**
   * A handshake for [key] in [scope] asks: [respond] runs with whether to `proceed` (only when [presents] and no other
   * scope has a request in flight there), and the answer is recorded, in one step (no request can start in between).
   */
  fun answer(key: String, scope: String, presents: Boolean, respond: (proceed: Boolean) -> Unit) =
      synchronized(lock) {
        val contested = othersInFlight(key, scope)
        val proceed = presents && !contested && projectViews == 0
        respond(proceed)
        if (proceed) proceeded = true
        answered[key] = scope
        // Contested: WebView now remembers this `cancel`, so the other scope's request in flight is not asked (it goes
        // without a certificate, fail closed) and will not answer: it no longer counts as in flight.
        if (contested) inFlight.remove(key) else inFlight[key]?.remove(scope)
        lock.notifyAll()
      }

  private fun register(key: String, scope: String) {
    inFlight.getOrPut(key) { HashMap() }[scope] = now()
  }

  private fun othersInFlight(key: String, scope: String): Boolean {
    val scopes = inFlight[key] ?: return false
    val cutoff = now() - flightMs
    scopes.entries.removeAll { it.value < cutoff }
    return scopes.keys.any { it != scope }
  }
}

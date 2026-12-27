// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxWebSessions' work behind its native seam (the generated AstryxWebSessionsModule
// interface), with no engine type: the web view's session registry. `create` validates an embedded page's session (each
// cookie under the platform's one cookie rule, network/AstryxCookieRules.checkSessionCookie; cookies need an ephemeral
// store; a pin is an https origin) and keeps it in memory under a random id with the namespace of the runtime that
// created it (its AstryxModuleHost); AstryxWebView's `sessionId` prop names it, and the view applies it only when its
// own runtime is that namespace. Nothing is written to disk or logged; a session ends with `remove` or when the process
// ends.
package org.astryx.platform.web

import android.net.Uri
import android.util.Base64
import java.security.SecureRandom
import org.astryx.platform.AstryxModuleHost
import org.astryx.platform.network.AstryxCookieRules
import org.astryx.platform.seam.AstryxSeamPromise
import org.astryx.platform.seam.AstryxWebSessionsSeamConstants
import org.astryx.platform.seam.AstryxWebSessionsSeamWebSessionCreateRequest
import org.astryx.platform.seam.AstryxWebSessionsSeamWebSessionCreateResult
import org.astryx.platform.seam.AstryxWebSessionsSeamWebSessionRemoveRequest
import org.astryx.platform.seam.AstryxWebSessionsSeamWebSessionRemoveResult
import org.astryx.platform.seam.AstryxWebSessionsModule as WebSessionsSeam

/** A registered session, as AstryxWebView applies it. */
internal class WebSessionRecord(val namespace: String, val cookies: List<SessionCookie>, val ephemeral: Boolean, val pinnedOrigin: String?, val pinnedPathPrefix: String?, val allowsPageStorage: Boolean = true)

internal object AstryxWebSessionRegistry {
  private val sessions = HashMap<String, WebSessionRecord>()
  private val random = SecureRandom()

  fun put(record: WebSessionRecord): String {
    val bytes = ByteArray(16).also(random::nextBytes)
    val id = Base64.encodeToString(bytes, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)
    synchronized(sessions) { sessions[id] = record }
    return id
  }

  /** The session `id` names, if the runtime `namespace` created it; else null. */
  fun lookup(id: String, namespace: String): WebSessionRecord? = synchronized(sessions) { sessions[id]?.takeIf { it.namespace == namespace } }

  /**
   * The record a view applies for `id`: the one it already applied while `id` still names it (kept after `remove`), else
   * a fresh lookup; null without an id or for an unknown one.
   */
  fun <R> resolve(id: String?, appliedId: String?, applied: R?, lookup: (String) -> R?): R? {
    if (id.isNullOrEmpty()) return null
    if (applied != null && id == appliedId) return applied
    return lookup(id)
  }

  fun remove(id: String, namespace: String) {
    synchronized(sessions) { if (sessions[id]?.namespace == namespace) sessions.remove(id) }
  }
}

/** AstryxWebSessions' work as its native seam: any engine calls it with typed values. */
internal class AstryxWebSessionsWork(private val host: AstryxModuleHost) : WebSessionsSeam {
  override fun constants(): AstryxWebSessionsSeamConstants = AstryxWebSessionsSeamConstants(version = MODULE_VERSION.toDouble())

  private fun createResult(status: String, sessionId: String, reason: String, message: String) =
      AstryxWebSessionsSeamWebSessionCreateResult(status = status, sessionId = sessionId, reason = reason, message = message)

  override fun create(request: AstryxWebSessionsSeamWebSessionCreateRequest, promise: AstryxSeamPromise<AstryxWebSessionsSeamWebSessionCreateResult>) {
    val cookies = ArrayList<SessionCookie>()
    for (input in request.cookies ?: emptyList()) {
      val cookie = SessionCookie(input.name, input.value, input.domain.lowercase(), input.path.orEmpty().ifEmpty { "/" })
      // The page is not known yet: the cookie's own host stands in; the view checks it against the page when it loads.
      AstryxCookieRules.checkSessionCookie(null, null, cookie.name, cookie.value, cookie.domain, cookie.path)?.let { (reason, message) ->
        return promise.resolve(createResult("error", "", reason, message))
      }
      cookies.add(cookie)
    }
    val ephemeral = request.isEphemeral ?: true
    if (cookies.isNotEmpty() && !ephemeral) return promise.resolve(createResult("error", "", "invalid-config", "Session cookies need an ephemeral store (isEphemeral)"))
    val pinned = request.pinnedOrigin.orEmpty()
    var pinOrigin: String? = null
    if (pinned.isNotEmpty()) {
      val uri = Uri.parse(pinned)
      if (uri.scheme?.lowercase() != "https" || uri.host.isNullOrEmpty()) return promise.resolve(createResult("error", "", "invalid-config", "pinnedOrigin is an https origin"))
      // The views compare with the default port dropped, so the pin is written the same way (`:443` never matched).
      pinOrigin = "https://${uri.host!!.lowercase()}${if (uri.port >= 0 && uri.port != 443) ":${uri.port}" else ""}"
    }
    val prefix = request.pinnedPathPrefix.orEmpty()
    if (prefix.isNotEmpty() && (pinOrigin == null || !prefix.startsWith("/"))) {
      return promise.resolve(createResult("error", "", "invalid-config", "pinnedPathPrefix starts with / and goes with pinnedOrigin"))
    }
    // Version 2 (web view revision 7): an older JavaScript sends no key; the page keeps its storage then.
    val allowsPageStorage = request.allowsPageStorage ?: true
    val namespace = host.namespace
    val id = AstryxWebSessionRegistry.put(WebSessionRecord(namespace, cookies, ephemeral, pinOrigin, prefix.ifEmpty { null }, allowsPageStorage))
    promise.resolve(createResult("ok", id, "", ""))
  }

  override fun remove(request: AstryxWebSessionsSeamWebSessionRemoveRequest, promise: AstryxSeamPromise<AstryxWebSessionsSeamWebSessionRemoveResult>) {
    AstryxWebSessionRegistry.remove(request.sessionId, host.namespace)
    promise.resolve(AstryxWebSessionsSeamWebSessionRemoveResult(status = "ok", reason = "", message = ""))
  }

  internal companion object {
    const val MODULE_VERSION = 1
  }
}

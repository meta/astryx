// Copyright (c) Meta Platforms, Inc. and affiliates.

// The sender a web message event reports (web view revision 11): the frame's serialized origin and whether it was the
// main frame — the engine's word (WebMessageListener's sourceOrigin and isMainFrame), never the page's data. Pure
// string work (no android.net.Uri), so the JVM tests cover it.
package org.astryx.platform.web

internal object AstryxWebMessageSender {
  /** An opaque origin (a sandboxed frame, inline HTML without a web base): the serialization the web platform uses. */
  const val OPAQUE = "null"

  /** What the legacy `@JavascriptInterface` bridge reports as the sender: unknown (the interface is in every frame), so "null" too. */
  const val UNKNOWN = OPAQUE

  // Credentials (`user:pass@`) are not part of an origin: dropped, so the result is always `scheme://host[:port]`.
  private val ORIGIN = Regex("^([A-Za-z][A-Za-z0-9+.-]*)://(?:[^/?#@]*@)?(\\[[^\\]/?#@]+\\]|[^/?#:\\[@]+)(?::(\\d+))?(?:[/?#].*)?$")

  /**
   * The serialized origin for the engine's source-origin string: `scheme://host[:port]`, scheme and host lower-cased, a
   * default port (http 80, https 443) dropped; `null` (OPAQUE) for an opaque one — "null", empty, or anything without a
   * `scheme://host`. Never a path, query, fragment or credentials (userinfo is dropped, as iOS's NSURLComponents does).
   */
  fun serialize(sourceOrigin: String?): String {
    if (sourceOrigin.isNullOrEmpty() || sourceOrigin == OPAQUE) return OPAQUE
    val match = ORIGIN.find(sourceOrigin.trim()) ?: return OPAQUE
    val scheme = match.groupValues[1].lowercase()
    val host = match.groupValues[2].lowercase()
    val port = match.groupValues[3].toIntOrNull()
    val defaultPort = port == null || (scheme == "https" && port == 443) || (scheme == "http" && port == 80)
    return if (defaultPort) "$scheme://$host" else "$scheme://$host:$port"
  }

}

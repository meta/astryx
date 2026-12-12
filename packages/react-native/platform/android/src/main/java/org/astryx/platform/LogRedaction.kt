// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. What this package may write to logcat about a URL or a message that can hold one (the
// iOS twin is ios/AstryxLogRedaction.mm).
//
// A media or bundle URL can be signed (its query grants access: a token, a signature, an expiry), and an error message
// or a project's JS error can quote such a URL in full. Logs are readable by anyone with the device (adb logcat, a bug
// report), so this package never logs a URL's path, query, fragment or user info: only its scheme and host (and port),
// e.g. `https://media.example.com`. Every Log call that mentions a URL or a message that may quote one goes through
// these functions (scripts/check-repository.py flags the ones that do not). Plain string work, so it runs off-device.
package org.astryx.platform

internal object LogRedaction {
  private val URL_IN_TEXT = Regex("[A-Za-z][A-Za-z0-9+.-]*://[^\\s\"'<>]+")

  /** `scheme://authority...` as `scheme://host[:port]`: the authority without user info, nothing after it. */
  private fun reduce(value: String): String {
    val separator = value.indexOf("://")
    if (separator <= 0) return "(not a URL)"
    val rest = value.substring(separator + 3)
    val end = rest.indexOfFirst { it == '/' || it == '?' || it == '#' }
    var authority = if (end < 0) rest else rest.substring(0, end)
    val at = authority.lastIndexOf('@')
    if (at >= 0) authority = authority.substring(at + 1)
    return "${value.substring(0, separator)}://$authority"
  }

  /** `url` (any object's string form) as `scheme://host[:port]`; "(none)" when empty, "(not a URL)" without a scheme. */
  fun url(url: Any?): String {
    val value = url?.toString().orEmpty()
    return if (value.isEmpty()) "(none)" else reduce(value)
  }

  /** `text` with every URL in it reduced to `scheme://host[:port]` (`url`); "" for null. */
  fun text(text: String?): String = if (text.isNullOrEmpty()) "" else URL_IN_TEXT.replace(text) { reduce(it.value) }

  private val PATH_IN_TEXT = Regex("(?<![A-Za-z0-9:/.])/(?:[^\\s/\"'<>“”]+/)+([^\\s/\"'<>“”]+)")

  /**
   * The `message` of a native result built from platform text (an exception's message): `text`, and every absolute file
   * path reduced to `…/<last component>` (a path names the app's data directory and the caller's files). A result's
   * message never carries a URL's path or query, a cookie, a key or a token (the API review's principle 1).
   */
  fun result(text: String?): String = PATH_IN_TEXT.replace(text(text)) { "…/${it.groupValues[1]}" }
}

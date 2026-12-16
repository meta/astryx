// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The Preview boundary's trusted-origin matching, the same rules and vectors as iOS's
// AstryxPreviewNormalizedOrigin / AstryxPreviewOriginInList:
//  - an origin is http or https, the scheme and host lower-cased, the default port and a lone trailing `/` dropped;
//    anything else (a path, query, fragment, userinfo, a host ending in `.`, another scheme) is no origin;
//  - an exact entry trusts the one origin it normalises to (an entry with a path trusts nothing);
//  - `*.<domain>` trusts https hosts strictly below the domain, on any port; the domain must contain a dot, must not end
//    with `.`, and must not itself be a public suffix (the package's list; without one every name is a public suffix), else the entry trusts nothing.
package org.astryx.platform

import org.astryx.platform.network.AstryxPublicSuffix

internal object AstryxTrustedOrigins {
  private fun hostChars(host: String) = host.isNotEmpty() && host.all { it in 'a'..'z' || it in '0'..'9' || it == '-' || it == '.' }

  private fun validHost(host: String) = hostChars(host) && !host.startsWith(".") && !host.endsWith(".") && ".." !in host

  /** `scheme://host[:port]` from parts (the project's computed origin): lower case, the default port dropped. */
  @JvmStatic
  fun originOf(scheme: String, host: String, port: Int): String {
    val s = scheme.lowercase()
    val shown = port.takeIf { it > 0 && !(s == "https" && it == 443) && !(s == "http" && it == 80) }
    return "$s://${host.lowercase()}${shown?.let { ":$it" }.orEmpty()}"
  }

  /** The normalised origin of `text`, or null when it is not exactly an http(s) origin (see the header). */
  @JvmStatic
  fun normalizedOrigin(text: String): String? {
    val raw = text.trim()
    val sep = raw.indexOf("://")
    if (sep <= 0) return null
    val scheme = raw.substring(0, sep).lowercase()
    if (scheme != "http" && scheme != "https") return null
    var rest = raw.substring(sep + 3)
    if (rest.endsWith("/")) rest = rest.dropLast(1)
    if (rest.isEmpty() || rest.any { it == '/' || it == '?' || it == '#' || it == '@' || it == '\\' || it.code <= 0x20 || it.code >= 0x7F }) return null
    var host = rest
    var port = -1
    val colon = rest.lastIndexOf(':')
    if (colon >= 0) {
      host = rest.substring(0, colon)
      val digits = rest.substring(colon + 1)
      if (digits.isEmpty() || digits.length > 5 || digits.startsWith("0") || digits.any { it !in '0'..'9' }) return null
      port = digits.toInt()
      if (port !in 1..65535) return null
    }
    host = host.lowercase()
    if (!validHost(host)) return null
    return originOf(scheme, host, port)
  }

  /** The domain a `*.<domain>` entry admits below, or null when the entry trusts nothing. */
  @JvmStatic
  internal fun wildcardDomain(entry: String, table: AstryxPublicSuffix.Table = AstryxPublicSuffix.table()): String? {
    if (!entry.startsWith("*.")) return null
    val domain = entry.substring(2).lowercase()
    if ('.' !in domain || !validHost(domain)) return null
    if (AstryxPublicSuffix.isPublicSuffix(domain, table)) return null
    return domain
  }

  /** Whether `origin` (normalised first) is trusted by one of `entries`. */
  @JvmStatic
  fun originInList(origin: String, entries: List<String>): Boolean = originInList(origin, entries, AstryxPublicSuffix.table())

  internal fun originInList(origin: String, entries: List<String>, table: AstryxPublicSuffix.Table): Boolean {
    val normalized = normalizedOrigin(origin) ?: return false
    val scheme = normalized.substringBefore("://")
    val host = normalized.substringAfter("://").substringBefore(':')
    for (entry in entries.map { it.trim() }.filter { it.isNotEmpty() }) {
      if (entry.startsWith("*.")) {
        val domain = wildcardDomain(entry, table) ?: continue
        if (scheme == "https" && host.endsWith(".$domain")) return true
      } else if (normalizedOrigin(entry) == normalized) {
        return true
      }
    }
    return false
  }
}

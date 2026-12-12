// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The Public Suffix List, ICANN and private sections, read from the `public-suffix.txt`
// Java resource when the package carries one (the same lookup runs in the app and in the JVM tests); a package without
// it has no table, and the fail-safe rule below holds. The iOS twin is ios/network/AstryxPublicSuffix.mm.
//
// The one table the platform uses to tell a public suffix (`com`, `co.uk`, `kawasaki.jp`'s wildcard) from a
// registrable domain: AstryxClientIdentity refuses a wildcard binding over a public suffix (`*.co.uk`), the cookie API
// refuses a public-suffix `domain`, and AstryxNetwork.getDomainInfo answers JavaScript. The list's algorithm: the
// longest matching rule wins, an exception rule (`!city.kobe.jp`) beats the wildcard it excepts, and a name with no
// rule has its last label as its suffix (the implicit `*`). Hosts compare in ASCII (punycode), lower case, without a
// trailing dot; the private section (`github.io`) is bundled too, as browsers and the WebView read it, so the platforms
// agree. It fails safe: a missing, empty or unparsable table (no rule) makes every name its own public suffix — cookies
// stay host-only and no wildcard identity binding matches — never the implicit rule.
package org.astryx.platform.network

internal object AstryxPublicSuffix {
  const val RESOURCE = "/public-suffix.txt"

  /** The parsed table. */
  class Table(val rules: Set<String>, val wildcards: Set<String>, val exceptions: Set<String>, val version: String)

  /** Parses the generated file's lines (comments skipped; `// List VERSION: …` read). */
  fun parse(lines: Sequence<String>): Table {
    val rules = HashSet<String>()
    val wildcards = HashSet<String>()
    val exceptions = HashSet<String>()
    var version = ""
    for (raw in lines) {
      val line = raw.trim()
      if (line.isEmpty()) continue
      if (line.startsWith("//")) {
        if (line.startsWith("// List VERSION:")) version = line.removePrefix("// List VERSION:").substringBefore(';').trim()
        continue
      }
      when {
        line.startsWith("!") -> exceptions.add(line.substring(1))
        line.startsWith("*.") -> wildcards.add(line.substring(2))
        else -> rules.add(line)
      }
    }
    // No rule survived (an empty, comments-only or truncated file): no table, so no version either.
    if (rules.isEmpty() && wildcards.isEmpty() && exceptions.isEmpty()) version = ""
    return Table(rules, wildcards, exceptions, version)
  }

  @Volatile private var loaded: Table? = null

  /** The table in the Java resource `resource`; an empty table (no rule, no version) when there is no such resource. */
  fun load(resource: String = RESOURCE): Table =
      AstryxPublicSuffix::class.java.getResourceAsStream(resource)?.bufferedReader(Charsets.UTF_8)?.use { parse(it.lineSequence().toList().asSequence()) }
          ?: Table(emptySet(), emptySet(), emptySet(), "")

  /** Whether the package carries the table (its resource has at least one rule). */
  fun hasTable(table: Table = table()): Boolean = table.rules.isNotEmpty() || table.wildcards.isNotEmpty() || table.exceptions.isNotEmpty()

  /** The package's table, read once (empty when the resource is missing: every name is then its own public suffix). */
  fun table(): Table = loaded ?: synchronized(this) { loaded ?: load().also { loaded = it } }

  private fun normalize(host: String): String = host.trim().trimEnd('.').lowercase()

  /** The public suffix of `host` under `table`; null for an empty name or one with an empty label. */
  fun publicSuffix(host: String, table: Table = table()): String? {
    val name = normalize(host)
    // ASCII host names only (the table is punycode): a Unicode name, or one carrying user info, a port or a path
    // (`@`, `:`, `/`), is no host this rule judges — callers read null as invalid (a wildcard over it is refused).
    if (name.any { !(it in 'a'..'z' || it in '0'..'9' || it == '-' || it == '.' || it == '_') }) return null
    val labels = name.split('.')
    if (labels.isEmpty() || labels.any { it.isEmpty() }) return null
    // No table (missing, empty, unparsable): every name is its own public suffix (fails safe; see the header).
    if (table.rules.isEmpty() && table.wildcards.isEmpty() && table.exceptions.isEmpty()) return name
    for (i in labels.indices) {
      val candidate = labels.subList(i, labels.size).joinToString(".")
      if (candidate in table.exceptions) return labels.subList(i + 1, labels.size).joinToString(".")
      if (candidate in table.rules) return candidate
      if (i + 1 < labels.size && labels.subList(i + 1, labels.size).joinToString(".") in table.wildcards) return candidate
    }
    return labels.last()
  }

  /** Whether `domain` is itself a public suffix (a wildcard binding or a cookie over it would span many sites). */
  fun isPublicSuffix(domain: String, table: Table = table()): Boolean {
    val suffix = publicSuffix(domain, table) ?: return true
    return suffix == normalize(domain)
  }

  /** The registrable domain of `host` (its public suffix plus one label); null when `host` is a public suffix itself. */
  fun registrableDomain(host: String, table: Table = table()): String? {
    val name = normalize(host)
    val suffix = publicSuffix(name, table) ?: return null
    if (suffix == name) return null
    val rest = name.removeSuffix(".$suffix")
    return "${rest.substringAfterLast('.')}.$suffix"
  }
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

// Test support: the public Kotlin surface of this module as the sources spell it (explicit API mode: every public
// declaration carries `public`; a public type's `protected` members count too), and the committed allow-list beside it
// (api/public-api.txt). A text scan over the
// module's own code style (two-space indentation, one declaration per line), not a Kotlin parser: PublicApiSurfaceTest
// pins the shapes it must read.
package org.astryx.platform

import java.io.File

internal object PublicApiSurface {
  private val MODIFIERS =
      setOf("public", "internal", "private", "protected", "abstract", "open", "final", "data", "enum", "sealed", "annotation", "inline", "value", "inner", "const", "lateinit", "expect", "actual", "external", "suspend", "infix", "operator", "tailrec", "override", "companion", "fun")
  private val KINDS = setOf("class", "interface", "object", "fun", "val", "var", "typealias", "constructor")
  private val VISIBILITIES = setOf("public", "internal", "private", "protected")

  private class Decl(val visibility: String?, val kind: String, val name: String, val isOverride: Boolean)

  private class Frame(val indent: Int, val name: String, val isPublic: Boolean, var headerOpen: Boolean)

  /** Every Kotlin source's public symbols (`<kind> <qualified name>`) and the problems found (missing explicit visibility, a stray `public`). */
  fun scan(files: List<File>, moduleDir: File): Pair<Map<String, String>, List<String>> {
    val symbols = sortedMapOf<String, String>()
    val problems = mutableListOf<String>()
    for (file in files) {
      val (found, bad) = scanText(file.relativeTo(moduleDir).path, file.readText())
      for (symbol in found) symbols[symbol] = ""
      problems += bad
    }
    return symbols to problems
  }

  /** One source's public symbols and problems; `fileName` labels the problems. */
  fun scanText(fileName: String, text: String): Pair<List<String>, List<String>> {
    val symbols = mutableListOf<String>()
    val problems = mutableListOf<String>()
    var pkg = ""
    val stack = mutableListOf<Frame>()
    var inBlockComment = false
    var inRawString = false
    val lines = text.split('\n')
    for ((index, raw) in lines.withIndex()) {
      val where = "$fileName:${index + 1}"
      if (inRawString) {
        if (raw.count { it == '"' } >= 3 && raw.contains("\"\"\"")) inRawString = false
        continue
      }
      if (inBlockComment) {
        if (raw.contains("*/")) inBlockComment = false
        continue
      }
      val code = stripComment(raw)
      val trimmed = code.trim()
      if (trimmed.isEmpty() || trimmed.startsWith("*") || trimmed.startsWith("/*")) {
        if (trimmed.startsWith("/*") && !trimmed.contains("*/")) inBlockComment = true
        continue
      }
      if (code.contains("\"\"\"") && code.split("\"\"\"").size % 2 == 0) inRawString = true
      if (trimmed.startsWith("package ")) {
        pkg = trimmed.removePrefix("package ").trim()
        continue
      }
      if (trimmed.startsWith("import ")) continue
      val indent = code.length - code.trimStart().length
      // A header's closing parenthesis (multi-line constructor parameters) is the header's own line.
      val top = stack.lastOrNull()
      if (top != null && top.headerOpen && indent == top.indent && trimmed.startsWith(")")) {
        if (trimmed.endsWith("{")) top.headerOpen = false else stack.removeAt(stack.size - 1)
        continue
      }
      while (stack.isNotEmpty() && stack.last().indent >= indent && !(stack.last().headerOpen && indent > stack.last().indent)) stack.removeAt(stack.size - 1)
      val parent = stack.lastOrNull()
      if (parent != null && parent.headerOpen && !trimmed.startsWith(")") && indent == parent.indent + 4 && trimmed.endsWith("{") && parseDecl(trimmed) == null) {
        parent.headerOpen = false // a supertype line ends the header and opens the body
        continue
      }
      val decl = parseDecl(trimmed) ?: continue
      val isTopLevel = indent == 0
      val isMember = parent != null && (indent == parent.indent + 2 || (parent.headerOpen && indent == parent.indent + 4))
      if (!isTopLevel && !isMember) continue // a local declaration
      val chainPublic = stack.all { it.isPublic }
      val path = (listOf(pkg) + stack.map { it.name }).filter { it.isNotEmpty() }.joinToString(".")
      if (isTopLevel || chainPublic) {
        when (decl.visibility) {
          null -> if (!decl.isOverride) problems += "$where: `${decl.kind} ${decl.name}` has no explicit visibility (public by default)"
          "public" -> symbols += "${decl.kind} $path.${decl.name}"
          // A subclass outside the module sees a public type's protected members: API as well.
          "protected" -> symbols += "protected ${decl.kind} $path.${decl.name}"
        }
      } else if (decl.visibility == "public") {
        problems += "$where: `public` on ${decl.name} inside a non-public type (drop the modifier)"
      }
      val isPublic = decl.visibility == "public" && (isTopLevel || chainPublic)
      if (decl.kind in setOf("class", "interface", "object", "enum")) {
        // Constructor parameters declared on the header line: `public val`s are API; a bare `val` is a missing modifier.
        if (isPublic) {
          for ((modifier, property) in headerProperties(trimmed)) {
            when (modifier) {
              null -> problems += "$where: constructor property `$property` of ${decl.name} has no explicit visibility"
              "public" -> symbols += "val $path.${decl.name}.$property"
            }
          }
        }
        val endsBody = trimmed.endsWith("{")
        val headerOpen = !endsBody && (trimmed.endsWith("(") || trimmed.endsWith(":") || trimmed.endsWith(","))
        if (endsBody || headerOpen) stack += Frame(indent, decl.name, isPublic, headerOpen)
      }
    }
    return symbols to problems
  }

  /** The allow-list: symbol to its reason (the text after `#`). */
  fun readAllowList(file: File): Map<String, String> {
    if (!file.exists()) return emptyMap()
    return file.readLines()
        .map { it.trim() }
        .filter { it.isNotEmpty() && !it.startsWith("#") }
        .associate { line -> line.substringBefore('#').trim() to line.substringAfter('#', "").trim() }
  }

  /** Rewrites the allow-list from the declared symbols, keeping each known symbol's reason. */
  fun writeAllowList(file: File, declared: Map<String, String>, previous: Map<String, String>) {
    val header =
        """
        |# The public API of the Android module (org.astryx.platform, @astryxdesign/react-native): every explicitly
        |# `public` Kotlin declaration under android/src/*/java and every `public` top-level Java type, one per line as `<kind>
        |# <qualified name>  # why it is public`, sorted. PublicApiSurfaceTest fails when the sources and this list differ. Regenerate, keeping the reasons:
        |#   ./gradlew :astryxdesign_react-native:testDebugUnitTest --tests '*PublicApiSurfaceTest*' -PastryxWritePublicApi=true
        |# A new line is API under the package's 0.x rule (it keeps working for one minor, with notice, before it goes), so it is reviewed as one.
        |""".trimMargin()
    val body = declared.keys.sorted().joinToString("\n") { symbol ->
      val reason = previous[symbol].orEmpty()
      if (reason.isEmpty()) symbol else "$symbol  # $reason"
    }
    file.parentFile?.mkdirs()
    file.writeText(header + "\n" + body + "\n")
  }

  // ---- parsing -----------------------------------------------------------------------------------------------------

  private fun parseDecl(trimmed: String): Decl? {
    var s = stripAnnotations(trimmed)
    if (s.isEmpty() || s.startsWith("@")) return null
    val words = s.split(Regex("\\s+"))
    val modifiers = mutableListOf<String>()
    var i = 0
    while (i < words.size && words[i] in MODIFIERS) {
      // `fun interface X` is an interface; `fun name(` is a function.
      if (words[i] == "fun" && (i + 1 >= words.size || words[i + 1] != "interface")) break
      modifiers += words[i]; i++
    }
    if (i >= words.size) return null
    val kindWord = words[i].substringBefore('(').substringBefore('<')
    if (kindWord !in KINDS) return null
    val rest = s.substring(s.indexOf(words[i]) + kindWord.length).trim()
    val kind =
        when {
          kindWord == "class" && "enum" in modifiers -> "enum"
          else -> kindWord
        }
    val name =
        when {
          kindWord == "constructor" -> "constructor"
          "companion" in modifiers -> rest.substringBefore(' ').substringBefore('{').takeIf { it.isNotEmpty() && it != ":" && it != "{" } ?: "Companion"
          else -> {
            val match = Regex("""^(?:<[^>]*>\s*)?(?:[\w.]+\.)?(`[^`]+`|\w+)""").find(rest) ?: return null
            match.groupValues[1]
          }
        }
    return Decl(modifiers.firstOrNull { it in VISIBILITIES }, kind, name, "override" in modifiers)
  }

  private fun stripAnnotations(text: String): String {
    var s = text
    while (s.startsWith("@")) {
      var end = 1
      while (end < s.length && (s[end].isLetterOrDigit() || s[end] == '_' || s[end] == '.' || s[end] == ':')) end++
      if (end < s.length && s[end] == '(') {
        var depth = 0
        while (end < s.length) {
          if (s[end] == '(') depth++ else if (s[end] == ')') { depth--; if (depth == 0) { end++; break } }
          end++
        }
      }
      s = s.substring(end).trimStart()
    }
    return s
  }

  /** `(private val a: Int, public val b: Int)` on a header line: each `val`/`var` with its visibility word (null when absent). */
  private fun headerProperties(trimmed: String): List<Pair<String?, String>> {
    val open = trimmed.indexOf('(')
    if (open < 0) return emptyList()
    var depth = 0
    var close = -1
    for (k in open until trimmed.length) {
      if (trimmed[k] == '(') depth++ else if (trimmed[k] == ')') { depth--; if (depth == 0) { close = k; break } }
    }
    if (close < 0) return emptyList()
    val params = trimmed.substring(open + 1, close)
    return Regex("""(?:^|,)\s*((?:@\w+(?:\([^)]*\))?\s+)*)((?:public|internal|private|protected)\s+)?(?:override\s+)?(?:val|var)\s+(\w+)""")
        .findAll(params)
        .map { it.groupValues[2].trim().takeIf { v -> v.isNotEmpty() } to it.groupValues[3] }
        .toList()
  }

  private fun stripComment(line: String): String {
    val out = StringBuilder()
    var quote: Char? = null
    var i = 0
    while (i < line.length) {
      val c = line[i]
      if (quote != null) {
        if (c == '\\' && i + 1 < line.length) { out.append(c).append(line[i + 1]); i += 2; continue }
        if (c == quote) quote = null
      } else {
        if (c == '"' || c == '\'') quote = c
        else if (c == '/' && i + 1 < line.length && line[i + 1] == '/') break
      }
      out.append(c); i++
    }
    return out.toString().trimEnd()
  }
}

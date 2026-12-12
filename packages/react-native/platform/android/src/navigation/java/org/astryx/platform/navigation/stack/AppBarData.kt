// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The app bar's data as pure Kotlin, JVM-tested: bar items as the router sends them (the
// screen spec's `StackBarItem`), menus (`AstryxMenuSpec`: `{version: 1, title?, items}` as JSON), title styles, and the
// large title's collapse math. The view code turns them into Material views.
package org.astryx.platform.navigation.stack

/** One bar item (the screen spec's `StackBarItem`). Kinds: `button`, `menu`; `spacer`/`flexibleSpacer` take no room on Android. */
internal data class BarItemData(
    val id: String,
    val kind: String = "button",
    val title: String? = null,
    val iconSf: String? = null,
    val iconGlyph: String? = null,
    val iconImage: String? = null,
    /** The glyph's drawing as a `VectorScene` JSON (spec revision 8): drawn when there is no image. */
    val iconScene: String? = null,
    val accessibilityLabel: String? = null,
    /** What a press does (TalkBack reads it as the click action's label: "double-tap to <hint>"). */
    val accessibilityHint: String? = null,
    val prominent: Boolean = false,
    val badge: String? = null,
    val badgeIndicator: Boolean = false,
    val badgeLabel: String? = null,
    val selected: Boolean = false,
    val disabled: Boolean = false,
    val hidden: Boolean = false,
    /** An `AstryxMenuSpec` as JSON ('' = none). */
    val menu: String = "",
) {
  val isSpacer: Boolean
    get() = kind == "spacer" || kind == "flexibleSpacer"

  val hasIcon: Boolean
    get() = !iconGlyph.isNullOrEmpty() || !iconImage.isNullOrEmpty() || !iconScene.isNullOrEmpty()

  /** What TalkBack reads: the label, else the title; a badge's spoken text is added. */
  val spokenLabel: String?
    get() {
      val base = accessibilityLabel?.takeIf { it.isNotEmpty() } ?: title?.takeIf { it.isNotEmpty() } ?: return null
      val badgeText = badgeLabel?.takeIf { it.isNotEmpty() } ?: badge?.takeIf { it.isNotEmpty() && !badgeIndicator }
      return if (badgeText != null) "$base, $badgeText" else base
    }

  /** The badge to draw: a dot (`badgeIndicator` wins), a text, or none. */
  val badgeKind: BadgeKind
    get() =
        when {
          badgeIndicator -> BadgeKind.DOT
          !badge.isNullOrEmpty() -> BadgeKind.TEXT
          else -> BadgeKind.NONE
        }

  companion object {
    /** From a JavaScript object (a ReadableMap converted to a Map by the caller). */
    fun of(map: Map<String, Any?>): BarItemData? {
      val id = map["id"] as? String ?: return null
      @Suppress("UNCHECKED_CAST") val icon = map["icon"] as? Map<String, Any?>
      return BarItemData(
          id = id,
          kind = map["kind"] as? String ?: "button",
          title = map["title"] as? String,
          iconSf = icon?.get("sf") as? String,
          iconGlyph = icon?.get("glyph") as? String,
          iconImage = icon?.get("image") as? String,
          iconScene = (icon?.get("scene") as? String)?.takeIf { it.isNotEmpty() },
          accessibilityLabel = map["accessibilityLabel"] as? String,
          accessibilityHint = (map["accessibilityHint"] as? String)?.takeIf { it.isNotEmpty() },
          prominent = map["prominent"] as? Boolean ?: false,
          badge = (map["badge"] as? String)?.takeIf { it.isNotEmpty() },
          badgeIndicator = map["badgeIndicator"] as? Boolean ?: false,
          badgeLabel = map["badgeLabel"] as? String,
          selected = map["selected"] as? Boolean ?: false,
          disabled = map["disabled"] as? Boolean ?: false,
          hidden = map["hidden"] as? Boolean ?: false,
          menu = map["menu"] as? String ?: "",
      )
    }
  }
}

internal enum class BadgeKind {
  NONE,
  DOT,
  TEXT,
}

/** One row of a menu: an action, or a submenu (`items`), or an inline section (`inline`: rows shown in place). */
internal data class MenuNode(
    val id: String,
    val title: String,
    val subtitle: String? = null,
    val destructive: Boolean = false,
    val disabled: Boolean = false,
    val checked: Boolean = false,
    val inline: Boolean = false,
    val children: List<MenuNode> = emptyList(),
) {
  val isGroup: Boolean
    get() = children.isNotEmpty()
}

internal data class MenuSpec(val title: String?, val items: List<MenuNode>) {
  companion object {
    /**
     * Parses an `AstryxMenuSpec` (version 1); null for '' or anything malformed or of another version. The whole decode
     * (the JSON read and the walk over its rows) fails safe: absurd nesting answers null instead of overflowing the stack.
     */
    fun parse(json: String): MenuSpec? {
      if (json.isBlank()) return null
      return runCatching {
        val root = MiniJson.parse(json) as? Map<*, *> ?: return@runCatching null
        val version = (root["version"] as? Number)?.toInt() ?: return@runCatching null
        if (version != 1) return@runCatching null
        MenuSpec(root["title"] as? String, nodes(root["items"]))
      }.getOrNull()
    }

    private fun nodes(value: Any?): List<MenuNode> =
        (value as? List<*>).orEmpty().mapNotNull { raw ->
          val row = raw as? Map<*, *> ?: return@mapNotNull null
          val children = nodes(row["items"])
          val title = row["title"] as? String ?: ""
          val id = row["id"] as? String ?: if (children.isNotEmpty()) "" else return@mapNotNull null
          MenuNode(
              id = id,
              title = title,
              subtitle = row["subtitle"] as? String,
              destructive = row["destructive"] as? Boolean ?: false,
              disabled = row["disabled"] as? Boolean ?: false,
              checked = row["checked"] as? Boolean ?: false,
              inline = row["inline"] as? Boolean ?: false,
              children = children,
          )
        }
  }
}

/** A title style (the screen spec's `StackTitleStyle`): sp sizes, CSS weights, an ARGB colour. */
internal data class TitleStyle(val fontFamily: String? = null, val fontSize: Float? = null, val fontWeight: Int? = null, val color: Int? = null) {
  companion object {
    fun of(map: Map<String, Any?>?): TitleStyle? {
      if (map == null) return null
      val weight = (map["fontWeight"] as? String)?.let { weightOf(it) }
      return TitleStyle(
          fontFamily = (map["fontFamily"] as? String)?.takeIf { it.isNotEmpty() },
          fontSize = (map["fontSize"] as? Number)?.toFloat()?.takeIf { it > 0f },
          fontWeight = weight,
          color = (map["color"] as? Number)?.toInt(),
      )
    }

    /** CSS weight names and numbers → 100…900; '' or unknown = null (the theme's). */
    fun weightOf(value: String): Int? =
        when (value) {
          "normal" -> 400
          "bold" -> 700
          "" -> null
          else -> value.toIntOrNull()?.takeIf { it in 1..1000 }?.let { ((it + 50) / 100 * 100).coerceIn(100, 900) }
        }
  }
}

/**
 * The large (collapsing) title follows the screen's scroll target on the UI thread (not nested scrolling): the bar
 * collapses by as much as the content scrolled, up to its scroll range, and its container colour lifts once content is
 * under it.
 */
internal object CollapsePlan {
  /** How far the bar is collapsed (px, 0…range) for the content's scroll offset. */
  fun offset(scrollY: Int, range: Int): Int = scrollY.coerceIn(0, maxOf(range, 0))

  /** The bar lifts (Material's scrolled container colour) once content passes under its collapsed height. */
  fun lifted(scrollY: Int, range: Int): Boolean = scrollY > maxOf(range, 0)

  /**
   * Where the content scrolls when it comes to rest with the large title part-way collapsed (UIKit's large title and
   * Material's snapping app bar never rest between): the nearer end, or the expanded end when the content cannot scroll
   * far enough to collapse it ([maxScroll] < range: a short list); null when it rests at an end or past the range.
   */
  fun snapTarget(scrollY: Int, range: Int, maxScroll: Int): Int? {
    if (range <= 0 || scrollY <= 0 || scrollY >= range) return null
    return if (scrollY * 2 >= range && maxScroll >= range) range else 0
  }
}

/** A small JSON reader for menu specs (objects, arrays, strings, numbers, booleans, null); no Android types. */
internal object MiniJson {
  fun parse(text: String): Any? {
    val reader = Reader(text)
    val value = reader.value()
    reader.skipSpace()
    require(reader.done()) { "trailing characters" }
    return value
  }

  private class Reader(private val s: String) {
    private var i = 0

    fun done() = i >= s.length

    fun skipSpace() {
      while (i < s.length && s[i].isWhitespace()) i++
    }

    fun value(): Any? {
      skipSpace()
      require(i < s.length) { "unexpected end" }
      return when (val c = s[i]) {
        '{' -> obj()
        '[' -> arr()
        '"' -> str()
        't' -> literal("true", true)
        'f' -> literal("false", false)
        'n' -> literal("null", null)
        else -> if (c == '-' || c.isDigit()) num() else throw IllegalArgumentException("unexpected '$c'")
      }
    }

    private fun literal(word: String, result: Any?): Any? {
      require(s.startsWith(word, i)) { "bad literal" }
      i += word.length
      return result
    }

    private fun num(): Number {
      val start = i
      while (i < s.length && (s[i].isDigit() || s[i] in "+-.eE")) i++
      val token = s.substring(start, i)
      return token.toLongOrNull() ?: token.toDouble()
    }

    private fun str(): String {
      i++ // opening quote
      val out = StringBuilder()
      while (true) {
        require(i < s.length) { "unterminated string" }
        val c = s[i++]
        when (c) {
          '"' -> return out.toString()
          '\\' -> {
            val e = s[i++]
            when (e) {
              'n' -> out.append('\n')
              't' -> out.append('\t')
              'r' -> out.append('\r')
              'b' -> out.append('\b')
              'f' -> out.append('\u000c')
              'u' -> {
                out.append(s.substring(i, i + 4).toInt(16).toChar())
                i += 4
              }
              else -> out.append(e)
            }
          }
          else -> out.append(c)
        }
      }
    }

    private fun arr(): List<Any?> {
      i++
      val out = ArrayList<Any?>()
      skipSpace()
      if (s[i] == ']') {
        i++
        return out
      }
      while (true) {
        out.add(value())
        skipSpace()
        when (s[i++]) {
          ',' -> continue
          ']' -> return out
          else -> throw IllegalArgumentException("expected , or ]")
        }
      }
    }

    private fun obj(): Map<String, Any?> {
      i++
      val out = LinkedHashMap<String, Any?>()
      skipSpace()
      if (s[i] == '}') {
        i++
        return out
      }
      while (true) {
        skipSpace()
        require(s[i] == '"') { "expected a key" }
        val key = str()
        skipSpace()
        require(s[i++] == ':') { "expected :" }
        out[key] = value()
        skipSpace()
        when (s[i++]) {
          ',' -> continue
          '}' -> return out
          else -> throw IllegalArgumentException("expected , or }")
        }
      }
    }
  }
}

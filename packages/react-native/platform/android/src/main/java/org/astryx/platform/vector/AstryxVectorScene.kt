// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.vector

import kotlin.math.max
import kotlin.math.min

/**
 * A `VectorScene` (src/vector/types.ts, wire versions 1 and 2) read into plain Kotlin values (no android.graphics here,
 * so it is unit-tested on the JVM against src/vector/conformance.json, the cases every reader shares).
 *
 * Reading never throws to the caller: an iterative scan refuses JSON nested deeper than [MAX_NESTING] before the
 * (recursive) reader runs, so the recursion is bounded by the JSON; malformed text is `unreadable`; a version other than
 * the integers 1 and 2 is `unsupported-version`. Inside, a node with a non-number where a number belongs is skipped, a
 * node of an unknown `type` is skipped, an unknown `fit` reads as `meet`, and optional scalars that are not finite
 * numbers take their defaults.
 */
internal object AstryxVectorScene {
  /** The deepest JSON nesting a reader accepts (types.ts VECTOR_MAX_NESTING: below every reader's own stack bound). */
  const val MAX_NESTING = 100

  data class Stop(val offset: Float, val argb: Int)

  sealed class Paint {
    data class Solid(val argb: Int) : Paint()
    data class Linear(val x1: Float, val y1: Float, val x2: Float, val y2: Float, val userUnits: Boolean, val box: FloatArray?, val stops: List<Stop>) : Paint()
    data class Radial(val cx: Float, val cy: Float, val r: Float, val userUnits: Boolean, val box: FloatArray?, val stops: List<Stop>) : Paint()
  }

  /** A shape or (version 2) a group. */
  sealed interface Node

  /** `cap`: 0 butt, 1 round, 2 square. `join`: 0 miter, 1 round, 2 bevel. */
  class Shape(
    val commands: FloatArray,
    val transform: FloatArray?,
    val fill: Paint?,
    val stroke: Paint?,
    val evenOdd: Boolean,
    val width: Float,
    val cap: Int,
    val join: Int,
    val miter: Float,
    val dash: FloatArray?,
    val dashOffset: Float,
    val opacity: Float,
    val nonScaling: Boolean,
  ) : Node

  /** Version 2: children drawn together, clipped (`clip` path), masked (`mask` nodes: alpha or luminance), faded, moved. */
  class Group(
    val children: List<Node>,
    val clip: FloatArray?,
    val clipEvenOdd: Boolean,
    val mask: List<Node>?,
    val luminance: Boolean,
    val opacity: Float,
    val transform: FloatArray?,
  ) : Node

  class Scene(val box: FloatArray?, val fit: String, val alignX: Float, val alignY: Float, val shapes: List<Node>)

  sealed class Result {
    class Ok(val scene: Scene) : Result()
    class Error(val reason: String, val message: String) : Result()
  }

  /** The scene, or why it is not drawn. An empty string is an empty scene (nothing to draw, nothing to report). */
  fun read(json: String?): Result {
    if (json.isNullOrEmpty()) return Result.Ok(Scene(null, "meet", 0.5f, 0.5f, emptyList()))
    if (nesting(json) > MAX_NESTING) return Result.Error("too-deep", "The scene nests deeper than $MAX_NESTING levels")
    val root = try {
      Json(json).document()
    } catch (_: IllegalArgumentException) {
      return Result.Error("unreadable", "The scene is not readable JSON")
    } as? Map<*, *> ?: return Result.Error("unreadable", "The scene is not readable JSON")
    val version = root["version"] as? Double
    if (version != 1.0 && version != 2.0) return Result.Error("unsupported-version", "The scene's version is not one this binary reads (1 or 2)")
    val boxValue = root["viewBox"]
    val box = if (boxValue == null) null else numbers(boxValue)?.takeIf { it.size == 4 } ?: return Result.Error("unreadable", "The scene's viewBox is not four numbers")
    val fit = (root["fit"] as? String)?.takeIf { it == "slice" || it == "none" } ?: "meet"
    return Result.Ok(Scene(box, fit, num(root, "alignX", 0.5f), num(root, "alignY", 0.5f), nodes(root["shapes"] as? List<*>)))
  }

  /** The scene or null (tests and callers that only draw). */
  fun parse(json: String?): Scene? = (read(json) as? Result.Ok)?.scene

  /** The deepest [ / { nesting, scanned iteratively (strings skipped). */
  fun nesting(text: String): Int {
    var depth = 0
    var max = 0
    var inString = false
    var escaped = false
    for (c in text) {
      if (inString) {
        if (escaped) escaped = false else if (c == '\\') escaped = true else if (c == '"') inString = false
      } else if (c == '"') {
        inString = true
      } else if (c == '[' || c == '{') {
        depth++
        if (depth > max) max = depth
      } else if (c == ']' || c == '}') {
        depth--
      }
    }
    return max
  }

  private fun finite(value: Any?): Float? = (value as? Double)?.takeIf { it.isFinite() }?.toFloat()

  private fun num(map: Map<*, *>, key: String, fallback: Float): Float = finite(map[key]) ?: fallback

  /** All finite numbers, or null. */
  private fun numbers(value: Any?): FloatArray? {
    val list = value as? List<*> ?: return null
    val out = FloatArray(list.size)
    for (i in list.indices) out[i] = finite(list[i]) ?: return null
    return out
  }

  /** Absent: Ok(null). Present: must be numbers (of `size`, 0 = any), else Bad. */
  private sealed class Opt {
    class Ok(val value: FloatArray?) : Opt()
    object Bad : Opt()
  }

  private fun optional(map: Map<*, *>, key: String, size: Int): Opt {
    if (!map.containsKey(key)) return Opt.Ok(null)
    val n = numbers(map[key]) ?: return Opt.Bad
    return if (size == 0 || n.size == size) Opt.Ok(n) else Opt.Bad
  }

  private fun nodes(list: List<*>?): List<Node> = list.orEmpty().mapNotNull { node(it as? Map<*, *>) }

  private fun node(item: Map<*, *>?): Node? {
    if (item == null) return null
    val type = item["type"]
    val transform = (optional(item, "transform", 6) as? Opt.Ok ?: return null).value
    if (type == "group") {
      val children = item["children"] as? List<*> ?: return null
      val clip = item["clip"]
      var clipPath: FloatArray? = null
      var clipEvenOdd = false
      if (item.containsKey("clip")) {
        val c = clip as? Map<*, *> ?: return null
        clipPath = numbers(c["path"]) ?: return null
        clipEvenOdd = c["fillRule"] == "evenodd"
      }
      val mask = item["mask"] as? Map<*, *>
      val maskNodes = (mask?.get("children") as? List<*>)?.let { nodes(it) }
      return Group(nodes(children), clipPath, clipEvenOdd, maskNodes, mask?.get("mode") == "luminance", min(1f, max(0f, num(item, "opacity", 1f))), transform)
    }
    if (type != null && type != "shape") return null
    val commands = numbers(item["path"]) ?: return null
    val dashRaw = (optional(item, "dash", 0) as? Opt.Ok ?: return null).value
    val fill = paint(item["fill"]) ?: return null
    val stroke = paint(item["stroke"]) ?: return null
    val dash = dashRaw?.map { max(0f, it) }?.takeIf { d -> d.any { it > 0f } }?.let { d ->
      // SVG repeats an odd list to make it even; Android's DashPathEffect needs an even count.
      (if (d.size % 2 == 1) d + d else d).toFloatArray()
    }
    return Shape(
      commands = commands,
      transform = transform,
      fill = fill.value,
      stroke = stroke.value,
      evenOdd = item["fillRule"] == "evenodd",
      width = max(0f, num(item, "strokeWidth", 1f)),
      cap = when (item["strokeCap"]) { "round" -> 1; "square" -> 2; else -> 0 },
      join = when (item["strokeJoin"]) { "round" -> 1; "bevel" -> 2; else -> 0 },
      miter = num(item, "strokeMiterLimit", 4f),
      dash = dash,
      dashOffset = num(item, "dashOffset", 0f),
      opacity = min(1f, max(0f, num(item, "opacity", 1f))),
      nonScaling = item["nonScalingStroke"] == true,
    )
  }

  /** A read paint (value null: none); null: the node is unreadable. */
  private class PaintRead(val value: Paint?)

  private fun paint(value: Any?): PaintRead? {
    if (value == null) return PaintRead(null)
    if (value is String) return PaintRead(color(value)?.let { Paint.Solid(it) })
    val g = value as? Map<*, *> ?: return PaintRead(null)
    val type = g["type"]
    val coords = when (type) { "linear" -> listOf("x1", "y1", "x2", "y2"); "radial" -> listOf("cx", "cy", "r"); else -> return PaintRead(null) }
    for (k in coords) if (g.containsKey(k) && finite(g[k]) == null) return null
    val box = (optional(g, "bbox", 4) as? Opt.Ok ?: return null).value
    val stops = (g["stops"] as? List<*>).orEmpty().mapNotNull { entry ->
      val stop = entry as? Map<*, *> ?: return@mapNotNull null
      val offset = finite(stop["offset"]) ?: return@mapNotNull null
      val c = color(stop["color"] as? String) ?: return@mapNotNull null
      Stop(min(1f, max(0f, offset)), c)
    }.sortedBy { it.offset }
    if (stops.isEmpty()) return PaintRead(null)
    val user = g["units"] == "user"
    return PaintRead(
      if (type == "linear") Paint.Linear(num(g, "x1", 0f), num(g, "y1", 0f), num(g, "x2", 1f), num(g, "y2", 0f), user, box, stops)
      else Paint.Radial(num(g, "cx", 0.5f), num(g, "cy", 0.5f), max(0f, num(g, "r", 0.5f)), user, box, stops),
    )
  }

  /** Whether a paint draws: a gradient in box units over a box of zero width or height does not (SVG). */
  fun paints(p: Paint?, measured: FloatArray?): Boolean {
    val box = when (p) {
      null -> return false
      is Paint.Solid -> return true
      is Paint.Linear -> if (p.userUnits) return true else p.box ?: measured
      is Paint.Radial -> if (p.userUnits) return true else p.box ?: measured
    } ?: return true
    return box[2] > 0f && box[3] > 0f
  }

  /** `#RRGGBBAA` → Android's 0xAARRGGBB, or null. */
  fun color(hex: String?): Int? {
    if (hex == null || hex.length != 9 || hex[0] != '#') return null
    val rgba = hex.substring(1).toLongOrNull(16) ?: return null
    val r = (rgba shr 24) and 0xff
    val g = (rgba shr 16) and 0xff
    val b = (rgba shr 8) and 0xff
    val a = rgba and 0xff
    return ((a shl 24) or (r shl 16) or (g shl 8) or b).toInt()
  }

  /** The user box → view transform `[sx, sy, tx, ty]` (SVG preserveAspectRatio); identity without a box. */
  fun boxTransform(scene: Scene, width: Float, height: Float): FloatArray {
    val box = scene.box ?: return floatArrayOf(1f, 1f, 0f, 0f)
    if (box[2] <= 0f || box[3] <= 0f) return floatArrayOf(1f, 1f, 0f, 0f)
    var sx = width / box[2]
    var sy = height / box[3]
    if (scene.fit == "meet") {
      sx = min(sx, sy)
      sy = sx
    } else if (scene.fit == "slice") {
      sx = max(sx, sy)
      sy = sx
    }
    val tx = (width - box[2] * sx) * scene.alignX - box[0] * sx
    val ty = (height - box[3] * sy) * scene.alignY - box[1] * sy
    return floatArrayOf(sx, sy, tx, ty)
  }

  /**
   * A small JSON reader (objects, arrays, strings, numbers as Double, booleans, null). Recursive, so it runs only after
   * [nesting] bounded the depth; anything malformed throws IllegalArgumentException.
   */
  private class Json(private val s: String) {
    private var i = 0

    fun document(): Any? {
      val v = value()
      skip()
      require(i == s.length) { "trailing text" }
      return v
    }

    private fun value(): Any? {
      skip()
      require(i < s.length) { "end of input" }
      return when (val c = s[i]) {
        '{' -> obj()
        '[' -> arr()
        '"' -> str()
        't' -> word("true", true)
        'f' -> word("false", false)
        'n' -> word("null", null)
        else -> if (c == '-' || c.isDigit()) number() else throw IllegalArgumentException("unexpected $c")
      }
    }

    private fun skip() {
      while (i < s.length && s[i].isWhitespace()) i++
    }

    private fun word(w: String, v: Any?): Any? {
      require(s.startsWith(w, i)) { "bad literal" }
      i += w.length
      return v
    }

    private fun number(): Double {
      val start = i
      while (i < s.length && (s[i].isDigit() || s[i] in "+-.eE")) i++
      return s.substring(start, i).toDoubleOrNull() ?: throw IllegalArgumentException("bad number")
    }

    private fun str(): String {
      i++
      val out = StringBuilder()
      while (i < s.length && s[i] != '"') {
        val c = s[i++]
        if (c == '\\') {
          require(i < s.length) { "bad escape" }
          when (val e = s[i++]) {
            'n' -> out.append('\n')
            't' -> out.append('\t')
            'r' -> out.append('\r')
            'b' -> out.append('\b')
            'f' -> out.append('\u000c')
            'u' -> {
              require(i + 4 <= s.length) { "bad escape" }
              out.append(s.substring(i, i + 4).toIntOrNull(16)?.toChar() ?: throw IllegalArgumentException("bad escape"))
              i += 4
            }
            else -> out.append(e)
          }
        } else {
          out.append(c)
        }
      }
      require(i < s.length) { "unterminated string" }
      i++
      return out.toString()
    }

    private fun arr(): List<Any?> {
      i++
      val out = ArrayList<Any?>()
      skip()
      if (i < s.length && s[i] == ']') {
        i++
        return out
      }
      while (true) {
        out.add(value())
        skip()
        require(i < s.length) { "unterminated array" }
        if (s[i] == ',') i++ else if (s[i] == ']') { i++; return out } else throw IllegalArgumentException("bad array")
      }
    }

    private fun obj(): Map<String, Any?> {
      i++
      val out = HashMap<String, Any?>()
      skip()
      if (i < s.length && s[i] == '}') {
        i++
        return out
      }
      while (true) {
        skip()
        require(i < s.length && s[i] == '"') { "bad key" }
        val key = str()
        skip()
        require(i < s.length && s[i] == ':') { "bad object" }
        i++
        out[key] = value()
        skip()
        require(i < s.length) { "unterminated object" }
        if (s[i] == ',') i++ else if (s[i] == '}') { i++; return out } else throw IllegalArgumentException("bad object")
      }
    }
  }
}

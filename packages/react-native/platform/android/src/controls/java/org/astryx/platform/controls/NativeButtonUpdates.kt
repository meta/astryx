// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Which parts of the native Button (AstryxNativeButtonView) an update re-applies (the
// Android twin of the iOS AstryxNativeButton's per-group diff). Props arrive on every re-render of the JS Button, even
// when nothing changed; re-applying everything rebuilt the ColorStateLists, the shape and the progress drawable, reset
// the text (a relayout) and measured the button UNSPECIFIED on each one. Each part is now applied only when its inputs
// changed against the inputs last applied, and the fitting size comes from a process-wide cache keyed by everything it
// depends on. The resulting MaterialButton state is the same as applying everything (NativeButtonUpdatesTest).
package org.astryx.platform.controls

/** Everything the native Button's drawing and size depend on, resolved from its props and the configuration. */
internal data class NativeButtonInputs(
    val title: String,
    val variant: String,
    val size: String,
    val buttonStyle: String,
    val loading: Boolean,
    val enabled: Boolean,
    val tint: Int,
    val tintForeground: Int?,
    val destructiveTint: Int,
    val dark: Boolean,
    /** The appearance's element radius (0: none sent). */
    val radius: Float,
    /** The configuration the text size and the dp conversions read (font scale, density, locales). */
    val fontScale: Float,
    val densityDpi: Int,
    val locales: String,
) {
  val elevated: Boolean
    get() = buttonStyle == "glass"
}

/** The groups of MaterialButton state, applied in this order. */
internal enum class NativeButtonPart {
  /** `text`. */
  TEXT,
  /** `isEnabled`. */
  ENABLED,
  /** Container and label ColorStateLists, icon tint, ripple, stroke. */
  COLOURS,
  /** `elevation` (an elevated button while enabled). */
  ELEVATION,
  /** Minimum height/width, text size, padding. */
  METRICS,
  /** Corner radius or Material's own shape. */
  SHAPE,
  /** The loading drawable (or none), its gravity and padding. */
  ICON,
}

/** The MaterialButton side of an update: one call per part, plus measuring and reporting the fitting size. */
internal interface NativeButtonTarget {
  fun applyPart(part: NativeButtonPart, inputs: NativeButtonInputs)

  /** The wrap-content size in dp (measured UNSPECIFIED). */
  fun measureFittingSize(): Pair<Float, Float>

  fun reportFittingSize(size: Pair<Float, Float>)
}

internal object NativeButtonUpdates {
  private fun colourKey(i: NativeButtonInputs): List<Any?> = listOf(i.variant, i.elevated, i.dark, i.tint, i.tintForeground, i.destructiveTint)

  /** The inputs each part reads; a part is re-applied when its key changed. */
  fun partKey(part: NativeButtonPart, i: NativeButtonInputs): Any? =
      when (part) {
        NativeButtonPart.TEXT -> i.title
        NativeButtonPart.ENABLED -> i.enabled
        NativeButtonPart.COLOURS -> colourKey(i)
        NativeButtonPart.ELEVATION -> i.elevated && i.enabled
        NativeButtonPart.METRICS -> listOf(i.size, i.fontScale, i.densityDpi)
        NativeButtonPart.SHAPE -> listOf(i.size, i.radius, i.elevated, i.densityDpi)
        // The drawable's size follows the text size and its colour the label; no drawable while not loading.
        NativeButtonPart.ICON -> if (i.loading) listOf(true, i.size, i.densityDpi, colourKey(i)) else false
      }

  /** The parts to re-apply going from `previous` (null: nothing applied yet, so every part) to `next`. */
  fun changedParts(previous: NativeButtonInputs?, next: NativeButtonInputs): List<NativeButtonPart> =
      NativeButtonPart.entries.filter { previous == null || partKey(it, previous) != partKey(it, next) }

  /** Everything the wrap-content size depends on: the label, the size's metrics, the loading icon, the configuration. */
  fun sizeKey(i: NativeButtonInputs): String = "${i.size}|${i.loading}|${i.fontScale}|${i.densityDpi}|${i.locales}|${i.title}"
}

/** Fitting sizes by NativeButtonUpdates.sizeKey, least recently used out first; main thread only. */
internal class NativeButtonSizeCache(private val maxEntries: Int = 512) {
  private val sizes =
      object : LinkedHashMap<String, Pair<Float, Float>>(16, 0.75f, true) {
        override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, Pair<Float, Float>>?): Boolean = size > maxEntries
      }

  fun get(key: String): Pair<Float, Float>? = sizes[key]

  fun put(key: String, size: Pair<Float, Float>) {
    sizes[key] = size
  }

  companion object {
    /** Shared by every native Button in the process (a list of buttons with the same label measures once). */
    val shared: NativeButtonSizeCache = NativeButtonSizeCache()
  }
}

/** One button's update state: the inputs last applied, and the size last reported. */
internal class NativeButtonUpdater(private val cache: NativeButtonSizeCache = NativeButtonSizeCache.shared) {
  internal var applied: NativeButtonInputs? = null
    private set
  private var reported: Pair<Float, Float>? = null

  /** Applies the parts whose inputs changed and reports the fitting size when its key changed. Nothing when equal. */
  fun update(next: NativeButtonInputs, target: NativeButtonTarget) {
    val previous = applied
    if (previous == next) return
    for (part in NativeButtonUpdates.changedParts(previous, next)) target.applyPart(part, next)
    applied = next
    val key = NativeButtonUpdates.sizeKey(next)
    if (previous != null && NativeButtonUpdates.sizeKey(previous) == key) return
    val size = cache.get(key) ?: target.measureFittingSize().also { cache.put(key, it) }
    if (size == reported) return
    reported = size
    target.reportFittingSize(size)
  }
}

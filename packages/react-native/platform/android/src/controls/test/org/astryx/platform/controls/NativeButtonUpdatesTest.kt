// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of NativeButtonUpdates: which parts of the native Button an update re-applies, when it measures, and
// that a run of updates leaves the same state as the last inputs applied to a fresh button (the iOS twin is
// AstryxNativeButtonPropsTests.mm). The MaterialButton's pixels are emulator evidence.
package org.astryx.platform.controls

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class NativeButtonUpdatesTest {
  /** Records the parts applied and, per part, the fields the view reads for it from the inputs it was given. */
  private class RecordingTarget : NativeButtonTarget {
    val applied = mutableListOf<NativeButtonPart>()
    val state = mutableMapOf<NativeButtonPart, Any?>()
    var measures = 0
    val reports = mutableListOf<Pair<Float, Float>>()

    override fun applyPart(part: NativeButtonPart, inputs: NativeButtonInputs) {
      applied += part
      // Written out by hand from AstryxNativeButtonView.applyPart (not NativeButtonUpdates.partKey).
      state[part] =
          when (part) {
            NativeButtonPart.TEXT -> inputs.title
            NativeButtonPart.ENABLED -> inputs.enabled
            NativeButtonPart.COLOURS ->
                listOf(inputs.variant, inputs.buttonStyle == "glass", inputs.dark, inputs.tint, inputs.tintForeground, inputs.destructiveTint)
            NativeButtonPart.ELEVATION -> inputs.buttonStyle == "glass" && inputs.enabled
            NativeButtonPart.METRICS -> listOf(inputs.size, inputs.fontScale, inputs.densityDpi)
            NativeButtonPart.SHAPE -> listOf(inputs.size, inputs.radius, inputs.buttonStyle == "glass", inputs.densityDpi)
            NativeButtonPart.ICON ->
                if (inputs.loading)
                    listOf(inputs.size, inputs.densityDpi, inputs.variant, inputs.buttonStyle == "glass", inputs.dark, inputs.tint, inputs.tintForeground, inputs.destructiveTint)
                else null
          }
    }

    override fun measureFittingSize(): Pair<Float, Float> {
      measures += 1
      return Pair(0f, 0f)
    }

    override fun reportFittingSize(size: Pair<Float, Float>) {
      reports += size
    }
  }

  private val base =
      NativeButtonInputs(
          title = "Done",
          variant = "secondary",
          size = "md",
          buttonStyle = "standard",
          loading = false,
          enabled = true,
          tint = 0xFF0A66FF.toInt(),
          tintForeground = null,
          destructiveTint = 0xFFC42B1C.toInt(),
          dark = false,
          radius = 0f,
          fontScale = 1f,
          densityDpi = 420,
          locales = "en-US",
      )

  @Test
  fun theFirstUpdateAppliesEveryPartAndMeasuresOnce() {
    val target = RecordingTarget()
    NativeButtonUpdater(NativeButtonSizeCache()).update(base, target)
    assertEquals(NativeButtonPart.entries.toList(), target.applied)
    assertEquals(1, target.measures)
    assertEquals(1, target.reports.size)
  }

  @Test
  fun equalPropsRebuildAndMeasureNothing() {
    val target = RecordingTarget()
    val updater = NativeButtonUpdater(NativeButtonSizeCache())
    updater.update(base, target)
    target.applied.clear()
    repeat(5) { updater.update(base.copy(), target) }
    assertEquals(emptyList<NativeButtonPart>(), target.applied)
    assertEquals(1, target.measures)
    assertEquals(1, target.reports.size)
  }

  @Test
  fun aTitleChangeRebuildsTheTextOnceAndMeasuresOnce() {
    val target = RecordingTarget()
    val updater = NativeButtonUpdater(NativeButtonSizeCache())
    updater.update(base, target)
    target.applied.clear()
    updater.update(base.copy(title = "Undo"), target)
    updater.update(base.copy(title = "Undo"), target)
    assertEquals(listOf(NativeButtonPart.TEXT), target.applied)
    assertEquals(2, target.measures)
  }

  @Test
  fun aColourChangeDoesNotMeasure() {
    val target = RecordingTarget()
    val updater = NativeButtonUpdater(NativeButtonSizeCache())
    updater.update(base, target)
    target.applied.clear()
    updater.update(base.copy(dark = true, tint = 0xFF00AA00.toInt()), target)
    assertEquals(listOf(NativeButtonPart.COLOURS), target.applied)
    assertEquals(1, target.measures)
  }

  @Test
  fun buttonsWithTheSameContentShareOneMeasurement() {
    val cache = NativeButtonSizeCache()
    val targets = List(100) { RecordingTarget() }
    targets.forEachIndexed { index, target -> NativeButtonUpdater(cache).update(base.copy(enabled = index % 2 == 0), target) }
    assertEquals(1, targets.sumOf { it.measures })
    assertTrue(targets.all { it.reports.size == 1 })
  }

  @Test
  fun aFontScaleChangeReappliesMetricsAndMeasures() {
    val target = RecordingTarget()
    val updater = NativeButtonUpdater(NativeButtonSizeCache())
    updater.update(base, target)
    target.applied.clear()
    updater.update(base.copy(fontScale = 1.3f), target)
    assertEquals(listOf(NativeButtonPart.METRICS), target.applied)
    assertEquals(2, target.measures)
  }

  @Test
  fun aRunOfUpdatesEndsInTheStateOfAFreshButton() {
    val steps =
        listOf(
            base,
            base.copy(title = "Saving", loading = true),
            base.copy(title = "Saving", loading = true, dark = true),
            base.copy(title = "Saved", variant = "primary", tintForeground = 0xFF000000.toInt(), dark = true),
            base.copy(title = "Saved", variant = "primary", enabled = false, buttonStyle = "glass", radius = 12f),
            base.copy(title = "Delete", variant = "destructive", size = "lg", radius = 12f),
            base.copy(title = "Delete", variant = "destructive", size = "sm", loading = true, fontScale = 1.3f),
            base.copy(title = "Ok", variant = "ghost", locales = "fr-FR"),
        )
    val cache = NativeButtonSizeCache()
    val running = RecordingTarget()
    val updater = NativeButtonUpdater(cache)
    for ((index, step) in steps.withIndex()) {
      updater.update(step, running)
      val fresh = RecordingTarget()
      NativeButtonUpdater(NativeButtonSizeCache()).update(step, fresh)
      assertEquals("after step $index", fresh.state, running.state)
      assertEquals("reported size after step $index", fresh.reports.last(), running.reports.last())
    }
  }
}

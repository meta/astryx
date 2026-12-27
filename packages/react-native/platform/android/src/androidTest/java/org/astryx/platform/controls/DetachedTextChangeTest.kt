// Copyright (c) Meta Platforms, Inc. and affiliates.

// Instrumented: a TextView host view changed while React Native keeps it out of the view tree (DetachedTextView). In a
// list that clips its rows (FlatList's removeClippedSubviews on Android), a row outside the viewport is created, laid out
// and measured but never added to its parent, so its views have no layout params; TextView.setText on such a view runs
// checkForRelayout, which read LayoutParams.width on null and crashed the app ("Toggle all" flipping Done → Undo on 100
// rows of native Buttons). Each case lays a view out unparented (as Fabric's updateLayout does), changes its text, then
// adds it to a parent the way a clipping parent does (addViewInLayout with its own params) and reads the text. Runs on an
// emulator on the device's own TextView (needs the `controls` capability):
// `:astryxdesign_react-native:connectedDebugAndroidTest`.
package org.astryx.platform.controls

import android.view.ContextThemeWrapper
import android.view.View.MeasureSpec
import android.view.ViewGroup
import android.widget.FrameLayout
import androidx.test.platform.app.InstrumentationRegistry
import com.facebook.react.uimanager.DisplayMetricsHolder
import com.facebook.react.uimanager.ThemedReactContext
import com.google.android.material.button.MaterialButton
import org.astryx.platform.selectableText.AstryxSelectableText
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Assert.fail
import org.junit.Before
import org.junit.Test

internal class DetachedTextChangeTest {
  private val instrumentation = InstrumentationRegistry.getInstrumentation()
  private val context = instrumentation.targetContext

  /** The button's dp conversions (PixelUtil) read React Native's display metrics, which a host initialises at startup. */
  @Before
  fun initDisplayMetrics() {
    DisplayMetricsHolder.initDisplayMetricsIfNotInitialized(context)
  }

  private fun themedReactContext(): ThemedReactContext = ThemedReactContext(TestReactContext(context), context, "Test", -1)

  /** Lays `view` out at a row's size the way Fabric's updateLayout does: measured and laid out, with no parent. */
  private fun layOutUnparented(view: android.view.View) {
    view.measure(MeasureSpec.makeMeasureSpec(300, MeasureSpec.EXACTLY), MeasureSpec.makeMeasureSpec(96, MeasureSpec.EXACTLY))
    view.layout(0, 0, 300, 96)
  }

  /** A parent that attaches a child the way React Native's clipping parent does (addViewInLayout with its own params). */
  private class ClippingParent(context: android.content.Context) : FrameLayout(context) {
    fun attachInLayout(child: android.view.View) {
      addViewInLayout(child, 0, ViewGroup.LayoutParams(0, 0), true)
    }
  }

  /** Adds `view` to a parent the way a clipping parent attaches a row that scrolled into view, and lays it out. */
  private fun attachAsClippingParent(view: android.view.View): FrameLayout {
    val parent = ClippingParent(view.context)
    parent.attachInLayout(view)
    layOutUnparented(view)
    return parent
  }

  private fun button(title: String): AstryxNativeButtonView =
      AstryxNativeButtonView(themedReactContext()).apply {
        this.title = title
        size = "sm"
        resolveAppearance()
        apply()
      }

  /** The framework behaviour this guards against: a laid-out TextView with no layout params throws on a text change. */
  @Test
  fun anUnparentedLaidOutTextViewThrowsOnSetText() {
    instrumentation.runOnMainSync {
      val plain = MaterialButton(ContextThemeWrapper(context, com.google.android.material.R.style.Theme_Material3_DayNight_NoActionBar))
      plain.text = "Done"
      layOutUnparented(plain)
      assertNull(plain.layoutParams)
      assertNotNull(plain.layout)
      try {
        plain.text = "Undo"
        fail("TextView.setText read the missing layout params without throwing; the guard may no longer be needed")
      } catch (expected: NullPointerException) {
        // TextView.checkForRelayout: LayoutParams.width on null.
      }
    }
  }

  @Test
  fun aDetachedButtonTakesATextChangeAndShowsItAfterAttach() {
    instrumentation.runOnMainSync {
      val view = button("Done")
      layOutUnparented(view)
      assertNull("unparented, as in a clipped row", view.layoutParams)
      assertNotNull("laid out: setText runs the relayout check", view.layout)
      view.title = "Undo"
      view.apply()
      assertEquals("Undo", view.text.toString())
      attachAsClippingParent(view)
      assertEquals("Undo", view.text.toString())
      assertTrue(view.measuredWidth > 0)
      // Further changes once attached.
      view.title = "Done"
      view.apply()
      assertEquals("Done", view.text.toString())
    }
  }

  @Test
  fun aDetachedButtonTakesEveryPartChange() {
    instrumentation.runOnMainSync {
      val view = button("Done")
      layOutUnparented(view)
      view.title = "Undo — a longer label"
      view.size = "lg"
      view.variant = "primary"
      view.loading = true
      view.enabledProp = false
      view.buttonStyle = "glass"
      view.apply()
      assertEquals("Undo — a longer label", view.text.toString())
      attachAsClippingParent(view)
      assertEquals("Undo — a longer label", view.text.toString())
    }
  }

  @Test
  fun anAttachedButtonKeepsItsParentsLayoutParams() {
    instrumentation.runOnMainSync {
      val view = button("Done")
      val parent = FrameLayout(view.context)
      parent.addView(view)
      val params = view.layoutParams
      layOutUnparented(view)
      view.title = "Undo"
      view.apply()
      assertSame("a view in the tree keeps its parent's params", params, view.layoutParams)
      assertEquals("Undo", view.text.toString())
    }
  }

  @Test
  fun aNeverLaidOutButtonGetsNoLayoutParams() {
    instrumentation.runOnMainSync {
      val view = AstryxNativeButtonView(themedReactContext())
      // As React Native preallocates: props before any layout. The first update measures the fitting size itself, so
      // TextView has a layout only after it; no params are added before then.
      view.title = "Done"
      view.resolveAppearance()
      assertNull(view.layout)
      view.apply()
      assertNull("no params before a text layout existed", view.layoutParams)
    }
  }

  private fun selectableContent(text: String): String =
      "{\"blocks\":[{\"role\":\"paragraph\",\"lineHeight\":18,\"runs\":[{\"text\":${JSONObject.quote(text)},\"fontSize\":13,\"color\":4278190080}]}]}"

  @Test
  fun aDetachedSelectableTextTakesATextChangeAndShowsItAfterAttach() {
    instrumentation.runOnMainSync {
      val view = AstryxSelectableText(ContextThemeWrapper(context, androidx.appcompat.R.style.Theme_AppCompat_Light))
      view.content = selectableContent("Done")
      view.afterProps()
      layOutUnparented(view)
      assertNull(view.layoutParams)
      assertNotNull(view.layout)
      view.content = selectableContent("Undo")
      view.afterProps()
      assertEquals("Undo", view.text.toString())
      // A selectability change sets the text again.
      view.isSelectableText = false
      view.afterProps()
      attachAsClippingParent(view)
      assertEquals("Undo", view.text.toString())
    }
  }
}

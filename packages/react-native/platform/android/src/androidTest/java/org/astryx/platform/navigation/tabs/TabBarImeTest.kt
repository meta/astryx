// Copyright (c) Meta Platforms, Inc. and affiliates.

// Instrumented: the tabs host under the on-screen keyboard. Under edge-to-edge the window keeps its full height with the
// IME up, so the bar would stay under the IME. A real tabs host on the main looper with a text field in its tab screen:
// the IME's show and hide (WindowInsetsCompat / WindowInsetsAnimationCompat, the system's own animation). While the IME
// is docked the bar and a docked accessory are GONE and the screen's bottom inset drops them; the bar stays through the
// show's animation and is back when the hide's animation starts. Beside the rail (a window 600 dp wide or more) the rail
// stays and the accessory leaves. Runs on an emulator with an on-screen keyboard (needs the `navigation` capability):
// `:astryxdesign_react-native:connectedDebugAndroidTest`.
package org.astryx.platform.navigation.tabs

import org.astryx.platform.navigation.ReactNavigationEngine
import org.astryx.platform.seam.AstryxTabScreenEvents
import org.astryx.platform.seam.AstryxTabScreenSeamInsetsEventInsets
import android.content.Intent
import android.os.SystemClock
import android.view.View
import android.view.ViewGroup
import android.widget.EditText
import android.widget.FrameLayout
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsAnimationCompat
import androidx.core.view.WindowInsetsCompat
import androidx.test.platform.app.InstrumentationRegistry
import com.facebook.react.uimanager.DisplayMetricsHolder
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.soloader.OpenSourceMergedSoMapping
import com.facebook.soloader.SoLoader
import com.google.android.material.navigation.NavigationBarView
import com.google.android.material.navigationrail.NavigationRailView
import org.astryx.platform.web.AstryxWebTestActivity
import org.astryx.platform.web.NoInstanceReactHost
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Before
import org.junit.Test

internal class TabBarImeTest {
  private val instrumentation = InstrumentationRegistry.getInstrumentation()
  private lateinit var activity: AstryxWebTestActivity
  private lateinit var host: AstryxTabsHostView
  private lateinit var screen: AstryxTabScreenView
  private lateinit var accessory: AstryxTabAccessoryView
  private lateinit var field: EditText

  /** The bar's visibility at each IME animation's start and end, seen from inside the content (after the host's own). */
  private val seen = ArrayList<String>()

  /** The tab screen's bottom inset (dp), as the host last reported it (`onScreenInsetsChange`). */
  @Volatile private var screenBottom = Double.NaN

  @Before
  fun setUp() {
    SoLoader.init(instrumentation.targetContext, OpenSourceMergedSoMapping)
    DisplayMetricsHolder.initDisplayMetricsIfNotInitialized(instrumentation.targetContext)
    val intent = Intent(instrumentation.targetContext, AstryxWebTestActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
    activity = instrumentation.startActivitySync(intent) as AstryxWebTestActivity
    instrumentation.runOnMainSync {
      // Edge to edge, as React Native 0.88 apps are (and Android 15 enforces): the window keeps its height with the IME up.
      WindowCompat.setDecorFitsSystemWindows(activity.window, false)
      val themed = ThemedReactContext(NoInstanceReactHost(activity.applicationContext), activity, "Main", 1)
      host = AstryxTabsHostView(themed, ReactNavigationEngine(themed))
      screen = AstryxTabScreenView(themed)
      screen.routeKey = "feed"
      screen.eventSink =
          object : AstryxTabScreenEvents {
            override fun onScreenInsetsChange(routeKey: String, width: Double, height: Double, insets: AstryxTabScreenSeamInsetsEventInsets, verticalBarEdge: String) {
              screenBottom = insets.bottom
            }
          }
      field = EditText(activity)
      screen.addView(field)
      host.addReactChild(screen, 0)
      // A docked bottom accessory (`bottomAccessory`): the host docks it above the bar.
      accessory = AstryxTabAccessoryView(themed)
      host.addReactChild(accessory, 1)
      activity.root.addView(host, FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT))
      ViewCompat.setWindowInsetsAnimationCallback(
          screen,
          object : WindowInsetsAnimationCompat.Callback(DISPATCH_MODE_CONTINUE_ON_SUBTREE) {
            override fun onStart(animation: WindowInsetsAnimationCompat, bounds: WindowInsetsAnimationCompat.BoundsCompat): WindowInsetsAnimationCompat.BoundsCompat {
              if (animation.typeMask and IME != 0) seen.add("start:${if (imeVisible()) "show" else "hide"}:${barState()}:${accessoryState()}")
              return bounds
            }

            override fun onProgress(insets: WindowInsetsCompat, runningAnimations: MutableList<WindowInsetsAnimationCompat>): WindowInsetsCompat = insets

            override fun onEnd(animation: WindowInsetsAnimationCompat) {
              if (animation.typeMask and IME != 0) seen.add("end:${if (imeVisible()) "show" else "hide"}:${barState()}:${accessoryState()}")
            }
          })
    }
    settle()
  }

  @After
  fun tearDown() {
    instrumentation.runOnMainSync {
      ViewCompat.getWindowInsetsController(field)?.hide(WindowInsetsCompat.Type.ime())
      activity.finish()
    }
  }

  /** React lays out its views (the host's content slot never moves them): the screen fills the host, the field on top. */
  private fun settle() {
    instrumentation.waitForIdleSync()
    instrumentation.runOnMainSync {
      screen.layout(0, 0, host.width, host.height)
      field.measure(View.MeasureSpec.makeMeasureSpec(host.width, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED))
      field.layout(0, host.height / 4, host.width, host.height / 4 + field.measuredHeight)
    }
    instrumentation.waitForIdleSync()
  }

  private fun bar(): NavigationBarView = (0 until host.childCount).map { host.getChildAt(it) }.filterIsInstance<NavigationBarView>().single()

  private fun barState(): String = if (bar().visibility == View.VISIBLE) "bar" else "gone"

  /** The rail (a window 600 dp wide or more, `automatic`) instead of the bottom bar. */
  private fun isRail(): Boolean {
    var rail = false
    instrumentation.runOnMainSync { rail = bar() is NavigationRailView }
    return rail
  }

  private fun accessoryState(): String = if (accessoryShown()) "acc" else "noacc"

  /** Shows the IME for the field; false when this device shows no on-screen keyboard. */
  private fun showIme(): Boolean {
    instrumentation.runOnMainSync {
      field.requestFocus()
      ViewCompat.getWindowInsetsController(field)?.show(WindowInsetsCompat.Type.ime())
    }
    val deadline = SystemClock.uptimeMillis() + 5_000
    var up = false
    while (!up && SystemClock.uptimeMillis() < deadline) {
      instrumentation.runOnMainSync { up = imeVisible() }
      if (!up) SystemClock.sleep(50)
    }
    return up
  }

  /** The accessory's slot (the host's docking view): GONE takes the accessory with it. */
  private fun accessoryShown(): Boolean = (accessory.parent as View).visibility == View.VISIBLE && accessory.isShown

  private fun imeVisible(): Boolean = ViewCompat.getRootWindowInsets(host)?.isVisible(IME) == true

  private fun waitFor(what: String, condition: () -> Boolean) {
    val deadline = SystemClock.uptimeMillis() + 10_000
    var met = false
    while (SystemClock.uptimeMillis() < deadline) {
      instrumentation.runOnMainSync { met = condition() }
      if (met) return
      SystemClock.sleep(50)
    }
    throw AssertionError("timed out waiting for $what (seen: $seen)")
  }

  @Test
  fun theBarLeavesWhileADockedImeIsUpAndComesBackAsItHides() {
    assumeTrue("a bottom bar (a window narrower than 600 dp)", !isRail())
    instrumentation.runOnMainSync {
      assertEquals(View.VISIBLE, bar().visibility)
      assertTrue("the accessory is docked and shown", accessoryShown())
    }
    waitFor("the screen's first insets") { !screenBottom.isNaN() }
    val withBar = screenBottom

    // An image with no on-screen keyboard (or a hardware keyboard only) shows none: nothing to check there.
    assumeTrue("an on-screen keyboard shows on this device", showIme())
    waitFor("the bar to leave with the IME up") { imeVisible() && bar().visibility == View.GONE }
    instrumentation.runOnMainSync { assertTrue("the accessory leaves with the bar", !accessoryShown()) }
    // The screen's bottom inset drops the bar (the system bars' inset is all that is left).
    waitFor("the screen's inset to drop the bar") { screenBottom < withBar }
    val withoutBar = screenBottom

    instrumentation.runOnMainSync { ViewCompat.getWindowInsetsController(field)?.hide(WindowInsetsCompat.Type.ime()) }
    waitFor("the bar to come back with the IME hidden") { !imeVisible() && bar().visibility == View.VISIBLE }
    instrumentation.runOnMainSync { assertTrue("the accessory comes back with the bar", accessoryShown()) }
    waitFor("the screen's inset to take the bar back (was $withBar dp, $withoutBar dp with the IME up)") { screenBottom == withBar }

    // The IME's own animations: the bar stays through the show and is back when the hide starts.
    val starts = seen.filter { it.startsWith("start:") }
    val ends = seen.filter { it.startsWith("end:") }
    assertTrue("the show's animation ran with the bar still there (seen: $seen)", starts.contains("start:show:bar:acc"))
    assertTrue("the show's end took the bar away (seen: $seen)", ends.contains("end:show:gone:noacc"))
    assertTrue("the hide's start brought the bar back (seen: $seen)", starts.contains("start:hide:bar:acc"))
  }

  @Test
  fun besideTheRailTheAccessoryLeavesWhileADockedImeIsUpAndTheRailStays() {
    assumeTrue("the rail (a window 600 dp wide or more)", isRail())
    instrumentation.runOnMainSync {
      assertEquals(View.VISIBLE, bar().visibility)
      assertTrue("the accessory is docked and shown", accessoryShown())
    }
    waitFor("the screen's first insets") { !screenBottom.isNaN() }
    val withAccessory = screenBottom

    assumeTrue("an on-screen keyboard shows on this device", showIme())
    // The accessory docks at the window's bottom, under the IME: it leaves; the rail at the start edge stays.
    waitFor("the accessory to leave with the IME up") { imeVisible() && !accessoryShown() }
    instrumentation.runOnMainSync { assertEquals("the rail stays", View.VISIBLE, bar().visibility) }
    waitFor("the screen's inset to drop the accessory") { screenBottom < withAccessory }
    val withoutAccessory = screenBottom

    instrumentation.runOnMainSync { ViewCompat.getWindowInsetsController(field)?.hide(WindowInsetsCompat.Type.ime()) }
    waitFor("the accessory to come back with the IME hidden") { !imeVisible() && accessoryShown() }
    instrumentation.runOnMainSync { assertEquals("the rail stays", View.VISIBLE, bar().visibility) }
    waitFor("the screen's inset to take the accessory back (was $withAccessory dp, $withoutAccessory dp with the IME up)") {
      screenBottom == withAccessory
    }

    // The IME's own animations: the accessory stays through the show and is back when the hide starts; the rail never
    // leaves.
    val starts = seen.filter { it.startsWith("start:") }
    val ends = seen.filter { it.startsWith("end:") }
    assertTrue("the show's animation ran with the accessory still there (seen: $seen)", starts.contains("start:show:bar:acc"))
    assertTrue("the show's end took the accessory away, not the rail (seen: $seen)", ends.contains("end:show:bar:noacc"))
    assertTrue("the hide's start brought the accessory back (seen: $seen)", starts.contains("start:hide:bar:acc"))
  }

  @Test
  fun aHiddenBarStaysHiddenWhenTheImeHides() {
    // `tabBarHidden` and the IME are separate reasons: the IME going away never shows a bar the app hid.
    instrumentation.runOnMainSync { host.tabBarHidden = true }
    settle()
    assumeTrue("an on-screen keyboard shows on this device", showIme())
    instrumentation.runOnMainSync { ViewCompat.getWindowInsetsController(field)?.hide(WindowInsetsCompat.Type.ime()) }
    waitFor("the IME to hide") { !imeVisible() }
    instrumentation.waitForIdleSync()
    instrumentation.runOnMainSync { assertEquals(View.GONE, bar().visibility) }
  }

  private companion object {
    val IME: Int = WindowInsetsCompat.Type.ime()
  }
}

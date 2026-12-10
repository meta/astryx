// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.app

import java.io.File
import java.lang.ref.WeakReference
import org.astryx.platform.ModuleSources
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The launch hold (AstryxLaunchHold / LaunchHoldState): a cold launch holds the system's launch window until JavaScript's
 * first content or the bound, whichever is first; a restored activity, a later activity once content showed (warm start,
 * recreate, rotation) and a second activity while one holds never hold; the test hook makes the bound the release. And
 * the launch URL rule (AstryxLaunchUrl), React Native's own (IntentModule.getInitialURL).
 */
class AstryxLaunchHoldTest {
  private val owner = Any()

  private fun begin(state: LaunchHoldState, restored: Boolean = false, ignore: Boolean = false, releases: MutableList<LaunchHoldState.Release> = mutableListOf()) =
      state.begin(restored, ignore, WeakReference(owner)) { releases.add(it) }

  @Test
  fun aColdLaunchHoldsUntilFirstContentThenNothingElseHolds() {
    val state = LaunchHoldState()
    val releases = mutableListOf<LaunchHoldState.Release>()
    val hold = begin(state, releases = releases)
    assertNotNull(hold)
    assertTrue(hold!!.holding)
    state.firstContent()
    assertFalse(hold.holding)
    assertEquals(listOf(LaunchHoldState.Release.FIRST_CONTENT), releases)
    // The bound's later call does nothing.
    state.release(hold, LaunchHoldState.Release.BOUND)
    assertEquals(listOf(LaunchHoldState.Release.FIRST_CONTENT), releases)
    // Warm start, recreate (density), rotation: content has shown in the process, so no later activity holds.
    assertTrue(state.contentShown)
    assertFalse(state.mayHold(restored = false))
    assertNull(begin(state))
  }

  @Test
  fun theBoundLetsGoWhenJavaScriptNeverReports() {
    val state = LaunchHoldState()
    val releases = mutableListOf<LaunchHoldState.Release>()
    val hold = begin(state, releases = releases)!!
    state.release(hold, LaunchHoldState.Release.BOUND)
    assertFalse(hold.holding)
    assertEquals(LaunchHoldState.Release.BOUND, state.lastRelease)
    assertTrue("a bound counts as shown: no later hold", state.contentShown)
    // JavaScript's late report changes nothing.
    state.firstContent()
    assertEquals(listOf(LaunchHoldState.Release.BOUND), releases)
  }

  @Test
  fun aRestoredActivityNeverHolds() {
    val state = LaunchHoldState()
    assertFalse(state.mayHold(restored = true))
    assertNull(begin(state, restored = true))
    // A fresh activity afterwards still may (nothing showed yet).
    assertNotNull(begin(state))
  }

  @Test
  fun aSecondActivityWhileOneHoldsDoesNotHold() {
    val state = LaunchHoldState()
    val first = begin(state)!!
    assertNull(begin(state))
    state.firstContent()
    assertFalse(first.holding)
  }

  @Test
  fun firstContentBeforeAnyHoldMeansNoHoldLater() {
    // JavaScript reported (e.g. a host pre-warmed by the application) before the activity drew: no hold.
    val state = LaunchHoldState()
    state.firstContent()
    assertNull(begin(state))
  }

  @Test
  fun theTestHookIgnoresJavaScriptSoTheBoundReleases() {
    val state = LaunchHoldState()
    val hold = begin(state, ignore = true)!!
    state.firstContent()
    assertTrue("JavaScript's report is ignored", hold.holding)
    state.release(hold, LaunchHoldState.Release.BOUND)
    assertFalse(hold.holding)
    assertEquals(LaunchHoldState.Release.BOUND, state.lastRelease)
  }

  @Test
  fun theTestHookCountsOnlyInADebuggableAppOrOnANonUserImage() {
    assertTrue(AstryxLaunchHold.honoursTestHook(asked = true, debuggable = true, buildType = "user"))
    assertTrue(AstryxLaunchHold.honoursTestHook(asked = true, debuggable = false, buildType = "userdebug"))
    assertFalse("a shipped app on a retail phone", AstryxLaunchHold.honoursTestHook(asked = true, debuggable = false, buildType = "user"))
    assertFalse(AstryxLaunchHold.honoursTestHook(asked = false, debuggable = true, buildType = "eng"))
  }

  @Test
  fun aDestroyedOwnerLetsGoWithoutCountingAsShown() {
    val state = LaunchHoldState()
    val releases = mutableListOf<LaunchHoldState.Release>()
    val hold = begin(state, releases = releases)!!
    state.activityDestroyed(Any())
    assertTrue("another activity's destroy is not the owner's", hold.holding)
    state.activityDestroyed(owner)
    assertFalse(hold.holding)
    assertEquals(listOf(LaunchHoldState.Release.DESTROYED), releases)
    assertFalse(state.contentShown)
    assertNotNull("the next fresh activity may hold", begin(state))
  }

  @Test
  fun withoutJavaScriptsWordTheRootsFirstContentPlusTheGraceLetsGo() {
    // An app with no reporter (another router, no router): it draws as soon as it has content, a grace later.
    val state = LaunchHoldState(graceMs = 100)
    val releases = mutableListOf<LaunchHoldState.Release>()
    val hold = begin(state, releases = releases)!!
    assertFalse("nothing under the root yet", state.onPreDraw(hold, now = 0, rootHasContent = false))
    assertFalse("content appeared: the grace starts", state.onPreDraw(hold, now = 300, rootHasContent = true))
    assertFalse(state.onPreDraw(hold, now = 399, rootHasContent = true))
    assertTrue(state.onPreDraw(hold, now = 400, rootHasContent = true))
    assertEquals(listOf(LaunchHoldState.Release.CONTENT_APPEARED), releases)
    assertTrue(state.contentShown)
    assertNull("no later hold", begin(state))
  }

  @Test
  fun withJavaScriptsWordOnlyFirstContentOrTheBoundLetGo() {
    // The router root said it will report (its first render, before its views mount).
    val state = LaunchHoldState(graceMs = 100)
    val releases = mutableListOf<LaunchHoldState.Release>()
    val hold = begin(state, releases = releases)!!
    assertTrue("a hold is running", state.claim())
    assertFalse(state.onPreDraw(hold, now = 0, rootHasContent = true))
    assertFalse("the root's scaffold is not the first content", state.onPreDraw(hold, now = 1000, rootHasContent = true))
    state.firstContent()
    assertTrue(state.onPreDraw(hold, now = 1001, rootHasContent = true))
    assertEquals(listOf(LaunchHoldState.Release.FIRST_CONTENT), releases)
  }

  @Test
  fun withJavaScriptsWordTheMountedScreenContentLetsGoAtThatFrame() {
    // The router host's screen content container mounted and laid out: this frame draws, with no JavaScript round trip.
    val state = LaunchHoldState(graceMs = 100)
    val releases = mutableListOf<LaunchHoldState.Release>()
    val hold = begin(state, releases = releases)!!
    state.claim()
    assertFalse("the root's scaffold, no screen yet", state.onPreDraw(hold, now = 0, rootHasContent = true, screenContentMounted = false))
    assertTrue(state.onPreDraw(hold, now = 300, rootHasContent = true, screenContentMounted = true))
    assertEquals(listOf(LaunchHoldState.Release.SCREEN_CONTENT_MOUNTED), releases)
    assertTrue(state.contentShown)
    state.firstContent()
    assertEquals("JavaScript's later report changes nothing", 1, releases.size)
  }

  @Test
  fun mountedScreenContentNeedsJavaScriptsWordAndNeverBeatsTheTestHook() {
    // Without the word (another router, no router) the content fallback and its grace decide, as before.
    val state = LaunchHoldState(graceMs = 100)
    val hold = begin(state)!!
    assertFalse(state.onPreDraw(hold, now = 0, rootHasContent = true, screenContentMounted = true))
    assertTrue(hold.holding)
    // The test hook: only the bound lets go.
    val hooked = LaunchHoldState(graceMs = 100)
    val held = begin(hooked, ignore = true)!!
    hooked.claim()
    assertFalse(hooked.onPreDraw(held, now = 0, rootHasContent = true, screenContentMounted = true))
    assertTrue(held.holding)
  }

  @Test
  fun theNativeSignAndTheRoutersContainersShareOneId() {
    val kotlin = AstryxLaunchHold.LAUNCH_CONTENT_NATIVE_ID
    val root = File(ModuleSources.moduleDir, "../..").canonicalFile // the package root
    assertTrue(File(root, "platform/src/performance/launchHold.ts").readText().contains("export const LAUNCH_CONTENT_NATIVE_ID = '$kotlin';"))
    for (host in listOf("src/navigation/stack/StackHostView.tsx", "src/navigation/tabs/TabsView.tsx")) {
      assertTrue("$host marks its screen content container", File(root, host).readText().contains("nativeID={LAUNCH_CONTENT_NATIVE_ID}"))
    }
  }

  @Test
  fun theWordInTheGraceStillHolds() {
    // A router root rendering in a commit after the root's first content (inside the grace) still holds for its report.
    val state = LaunchHoldState(graceMs = 100)
    val hold = begin(state)!!
    assertFalse(state.onPreDraw(hold, now = 0, rootHasContent = true))
    state.claim()
    assertFalse(state.onPreDraw(hold, now = 500, rootHasContent = true))
    assertTrue(hold.holding)
  }

  @Test
  fun theWordBeforeTheActivityHoldsIsKeptAndAnsweredHonestly() {
    val state = LaunchHoldState(graceMs = 100)
    assertTrue("nothing showed yet: a hold may still start", state.claim())
    val hold = begin(state)!!
    assertFalse(state.onPreDraw(hold, now = 1000, rootHasContent = true))
    state.release(hold, LaunchHoldState.Release.BOUND)
    assertFalse("content has shown: no hold", state.claim())
  }

  @Test
  fun theTestHookAlsoIgnoresTheContentFallback() {
    val state = LaunchHoldState(graceMs = 100)
    val hold = begin(state, ignore = true)!!
    assertFalse(state.onPreDraw(hold, now = 0, rootHasContent = true))
    assertFalse(state.onPreDraw(hold, now = 2000, rootHasContent = true))
    assertTrue(hold.holding)
  }

  @Test
  fun theBoundIsTwoAndAHalfSecondsAndTheGraceAFewFrames() {
    assertEquals(100L, AstryxLaunchHold.GRACE_MS)
    assertEquals(2500L, AstryxLaunchHold.BOUND_MS)
  }

  @Test
  fun theLaunchUrlIsReactNativesInitialUrl() {
    assertEquals("astryx://detail/1", AstryxLaunchUrl.of("android.intent.action.VIEW", "astryx://detail/1"))
    assertEquals("astryx://tag", AstryxLaunchUrl.of("android.nfc.action.NDEF_DISCOVERED", "astryx://tag"))
    assertNull("a MAIN launch has no URL", AstryxLaunchUrl.of("android.intent.action.MAIN", "astryx://x"))
    assertNull(AstryxLaunchUrl.of("android.intent.action.VIEW", null))
    assertNull(AstryxLaunchUrl.of(null, null))
    // The inlined constants are the framework's.
    assertEquals(android.content.Intent.ACTION_VIEW, AstryxLaunchUrl.ACTION_VIEW)
    assertEquals(android.nfc.NfcAdapter.ACTION_NDEF_DISCOVERED, AstryxLaunchUrl.ACTION_NDEF_DISCOVERED)
  }

  @Test
  fun bothShellsInstallTheHoldAndCaptureTheUrl() {
    // The generated shell's activity and the app-lifecycle host both run it (the hooks are shared; the host never attaches
    // to the generated shell's activity, so nothing runs twice).
    val app = File(ModuleSources.moduleDir, "src/main/java/org/astryx/platform/app")
    val activity = File(app, "AstryxReactActivity.kt").readText()
    assertTrue(activity.contains("AstryxLaunchUrl.capture(intent)"))
    assertTrue(activity.contains("AstryxLaunchHold.install(this, restored = savedInstanceState != null)"))
    assertTrue(activity.indexOf("AstryxLaunchUrl.capture(intent)") < activity.indexOf("delegate.onCreate(savedInstanceState)"))
    assertTrue(activity.indexOf("delegate.onCreate(savedInstanceState)") < activity.indexOf("AstryxLaunchHold.install("))
    val host = File(app, "AstryxAppLifecycleHost.kt").readText()
    assertTrue(host.contains("AstryxLaunchUrl.capture(activity.intent)"))
    assertTrue(host.contains("AstryxLaunchHold.install(activity, restored)"))
  }
}

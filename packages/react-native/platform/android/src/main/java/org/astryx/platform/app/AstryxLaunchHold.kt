// Copyright (c) Meta Platforms, Inc. and affiliates.

// The launch hold: on a cold start the system removes its launch window (the splash screen on API 31+, the theme's window
// background below) at the activity's first drawn frame. That frame came right after React Native's first mounts (the
// empty root views), long before the bundle had rendered the first screen, so the page fill showed alone for ~0.5–1 s
// (Android 16 emulator) between the splash and the first content. The shell activity instead skips drawing from its
// creation until the first of:
// - once JavaScript said it will report its first content (AstryxLaunch.holdUntilFirstContent, from the first render of
//   the library's router root, before that render's views mount): the first frame in which a router host's screen
//   content container (nativeID LAUNCH_CONTENT_NATIVE_ID) is mounted and laid out, checked natively at each frame, so
//   the release does not wait for that layout to reach JavaScript and come back; or JavaScript's report itself
//   (AstryxLaunch.firstContent: the router's first focused screen layout, or AstryxPerformance.markFirstFrame), whichever
//   comes first;
// - without that word, the React root's first content appearing (a child under the ReactRootView) plus GRACE_MS, for a
//   later commit to say it: an app with no reporter (another router, no router) draws as soon as it has
//   content, as without the hold;
// - BOUND_MS passes (a launch whose JavaScript never reports still shows).
// Skipping a draw is a pre-draw listener on the activity's content returning false: what androidx core-splashscreen's
// setKeepOnScreenCondition does on API 31+ (SplashScreen.Impl31). The platform does not use that library: it needs
// installSplashScreen() before super.onCreate and a Theme.SplashScreen activity theme, it draws its own splash view
// below API 31 (a visible change for every app on the window background today), and an app's own splash library may
// already install it on the same activity (a second install would replace its theme and condition). The listener
// holds any API level and composes with any other hold on the same activity (all must let go).
//
// No hold when nothing waits for JavaScript: a restored or re-created activity (saved state: the React host and its
// content survive, or Android restores the process), any activity once content has shown in the process (a warm start,
// a second task, a recreate after a configuration change), or a second activity while one is held.
//
// Test hook (development only): the launch intent's boolean extra IGNORE_FIRST_CONTENT_EXTRA makes the hold ignore
// JavaScript and the content fallback, so the bound is what lets go — honoured in a debuggable app or on a non-`user`
// system image (an emulator), never on a shipped app on a retail phone.
package org.astryx.platform.app

import android.app.Activity
import android.content.pm.ApplicationInfo
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.util.Log
import android.view.View
import android.view.ViewGroup
import android.view.ViewTreeObserver
import com.facebook.react.ReactRootView
import com.facebook.react.uimanager.util.ReactFindViewUtil

internal object AstryxLaunchHold {
  /**
   * How long the hold waits for JavaScript at most. Well above the slowest first content measured on a cold launch
   * (Android 16 emulator, release bundle) and below the 5 s input-dispatch timeout: a launch whose JavaScript never
   * reports shows its first frame after this.
   */
  const val BOUND_MS: Long = 2500L

  /**
   * Without JavaScript's word, how long after the React root's first content the hold still waits for it (a router root
   * that renders in a commit after the first one): a few frames, the most an app without a reporter waits.
   */
  const val GRACE_MS: Long = 100L

  /** The launch intent's test-only extra: ignore JavaScript's report, release by the bound (see the file comment). */
  const val IGNORE_FIRST_CONTENT_EXTRA: String = "org.astryx.platform.launchHold.ignoreFirstContent"

  private const val TAG = "AstryxPlatform"

  /** The nativeID of the router hosts' screen content containers (platform/src/performance/launchHold.ts). */
  const val LAUNCH_CONTENT_NATIVE_ID: String = "astryx-launch-content"

  private val main by lazy { Handler(Looper.getMainLooper()) }

  /** The process's hold state (main thread, except the word that JavaScript says synchronously on its own thread). */
  internal val state = LaunchHoldState()

  /**
   * Main thread, after the activity's content view is set. Holds [activity]'s first frames until the first content (or
   * the fallbacks above); nothing for a restored activity, once content has shown in the process, or while another hold
   * runs. Returns whether it holds.
   */
  @JvmStatic
  fun install(activity: Activity, restored: Boolean): Boolean {
    if (!state.mayHold(restored)) return false
    val content: View = activity.findViewById(android.R.id.content) ?: return false
    val ignore = honoursTestHook(
        asked = runCatching { activity.intent?.getBooleanExtra(IGNORE_FIRST_CONTENT_EXTRA, false) }.getOrNull() == true,
        debuggable = (activity.applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE) != 0,
        buildType = Build.TYPE,
    )
    val startedAt = SystemClock.uptimeMillis()
    lateinit var hold: LaunchHoldState.Hold
    val listener = ViewTreeObserver.OnPreDrawListener {
      state.onPreDraw(hold, SystemClock.uptimeMillis(), rootHasContent(content), screenContentMounted = state.claimed && screenContentMounted(content))
    }
    hold =
        state.begin(restored, ignore, java.lang.ref.WeakReference(activity)) { reason ->
          val observer = content.viewTreeObserver
          if (observer.isAlive) observer.removeOnPreDrawListener(listener)
          content.invalidate()
          Log.i(TAG, "launch hold: released by ${reason.name.lowercase()} after ${SystemClock.uptimeMillis() - startedAt} ms")
        } ?: return false
    content.viewTreeObserver.addOnPreDrawListener(listener)
    main.postDelayed({ state.release(hold, LaunchHoldState.Release.BOUND) }, BOUND_MS)
    if (ignore) Log.i(TAG, "launch hold: test hook on, JavaScript's first content is ignored (bound $BOUND_MS ms)")
    return true
  }

  /** Any thread (JavaScript's, synchronously): JavaScript will report its first content. True when a hold is running. */
  @JvmStatic
  fun holdUntilFirstContent(): Boolean = state.claim()

  /** Main thread: JavaScript laid out the first content; the held activity draws at the next frame. */
  @JvmStatic
  fun firstContent() {
    state.firstContent()
  }

  /** Main thread: the held activity went away before it drew (finished during launch); nothing stays registered. */
  @JvmStatic
  fun activityDestroyed(activity: Activity) {
    state.activityDestroyed(activity)
  }

  /** The test hook counts only in a debuggable app or on a non-`user` system image (an emulator). */
  @JvmStatic
  internal fun honoursTestHook(asked: Boolean, debuggable: Boolean, buildType: String?): Boolean = asked && (debuggable || buildType != "user")

  /** Whether a router host's screen content container under [content] is mounted and laid out (non-zero size). */
  private fun screenContentMounted(content: View): Boolean {
    val container = ReactFindViewUtil.findView(content, LAUNCH_CONTENT_NATIVE_ID) ?: return false
    return container.isAttachedToWindow && container.width > 0 && container.height > 0
  }

  /** Whether the React root under [content] has its first child (React Native's own "content appeared"). */
  private fun rootHasContent(content: View): Boolean {
    val root = findReactRoot(content, 4) ?: return false
    return root.childCount > 0
  }

  private fun findReactRoot(view: View, depth: Int): ViewGroup? {
    if (view is ReactRootView) return view
    if (depth == 0 || view !is ViewGroup) return null
    for (i in 0 until view.childCount) findReactRoot(view.getChildAt(i), depth - 1)?.let { return it }
    return null
  }
}

/**
 * The launch hold's rules, Android-free (AstryxLaunchHoldTest): when a hold may start, what each frame decides, which
 * call lets it go, and what the process remembers. Main thread, except [claim].
 */
internal class LaunchHoldState(private val graceMs: Long = AstryxLaunchHold.GRACE_MS) {
  /** Why a hold let go (logged, and read by tests). */
  enum class Release { FIRST_CONTENT, SCREEN_CONTENT_MOUNTED, CONTENT_APPEARED, BOUND, DESTROYED }

  class Hold internal constructor(val ignoreFirstContent: Boolean, val owner: java.lang.ref.WeakReference<Any>, private val onRelease: (Release) -> Unit) {
    @Volatile var holding: Boolean = true
      private set
    /** When the React root's first content appeared (uptime ms), while JavaScript has not said it will report. */
    var contentAppearedAt: Long = -1L

    internal fun end(reason: Release) {
      holding = false
      onRelease(reason)
    }
  }

  /** True once content has shown in the process (JavaScript reported it, the root's content drew, or a bound passed). */
  var contentShown: Boolean = false
    private set
  @Volatile var current: Hold? = null
    private set
  /** JavaScript said it will report its first content (sticky for the process's launch). */
  @Volatile var claimed: Boolean = false
    private set
  var lastRelease: Release? = null
    private set

  /** Whether an activity created now may hold: a fresh one, before any content showed, with no hold running. */
  fun mayHold(restored: Boolean): Boolean = !contentShown && !restored && current == null

  /** Starts a hold, or null when [mayHold] says no. */
  fun begin(restored: Boolean, ignoreFirstContent: Boolean, owner: java.lang.ref.WeakReference<out Any>, onRelease: (Release) -> Unit): Hold? {
    if (!mayHold(restored)) return null
    @Suppress("UNCHECKED_CAST")
    return Hold(ignoreFirstContent, owner as java.lang.ref.WeakReference<Any>, onRelease).also { current = it }
  }

  /** JavaScript's word: it will report its first content. True when a hold is running (or may still start). */
  fun claim(): Boolean {
    claimed = true
    return current?.holding == true || !contentShown
  }

  /**
   * One frame of a running hold: whether the activity draws. Without JavaScript's word, the root's first content plus
   * the grace lets go (CONTENT_APPEARED); with it, a router host's screen content mounted and laid out lets go at this
   * frame (SCREEN_CONTENT_MOUNTED), else firstContent or the bound do; with the test hook, only the bound.
   */
  fun onPreDraw(hold: Hold, now: Long, rootHasContent: Boolean, screenContentMounted: Boolean = false): Boolean {
    if (!hold.holding) return true
    if (hold.ignoreFirstContent) return false
    if (claimed) {
      if (!screenContentMounted) return false
      release(hold, Release.SCREEN_CONTENT_MOUNTED)
      return true
    }
    if (!rootHasContent) return false
    if (hold.contentAppearedAt < 0) hold.contentAppearedAt = now
    if (now - hold.contentAppearedAt < graceMs) return false
    release(hold, Release.CONTENT_APPEARED)
    return true
  }

  /** JavaScript's report: content has shown; a running hold lets go (unless the test hook ignores the report). */
  fun firstContent() {
    val hold = current
    if (hold != null && hold.ignoreFirstContent) return
    contentShown = true
    if (hold != null) release(hold, Release.FIRST_CONTENT)
  }

  /** The owner of the running hold went away: it lets go (content did not show: a later activity may hold). */
  fun activityDestroyed(owner: Any) {
    val hold = current ?: return
    if (hold.owner.get() === owner) release(hold, Release.DESTROYED)
  }

  /** Lets [hold] go (once; later calls do nothing). */
  fun release(hold: Hold, reason: Release) {
    if (!hold.holding) return
    if (reason != Release.DESTROYED) contentShown = true
    if (current === hold) current = null
    lastRelease = reason
    hold.end(reason)
  }
}

/**
 * The launch URL, read when the activity is created, for AstryxLaunch.initialURL(): what React Native's
 * Linking.getInitialURL() answers (IntentModule: the intent's data when its action is VIEW or NDEF_DISCOVERED, else
 * null), handed to JavaScript synchronously so the router builds the first screen without waiting a frame. The newest
 * shell activity's intent counts (a recreated activity keeps its intent, as React Native's read does); onNewIntent does
 * not change it (React Native's initial URL stays the launch's too). Main thread writes, any thread reads.
 */
internal object AstryxLaunchUrl {
  @Volatile private var url: String? = null

  /** The activity's launch intent (before or in onCreate). */
  @JvmStatic
  fun capture(intent: android.content.Intent?) {
    url = of(intent)
  }

  /** The launch URL, or null when the app was launched without one. */
  @JvmStatic
  fun get(): String? = url

  @JvmStatic
  internal fun of(intent: android.content.Intent?): String? = intent?.let { of(it.action, it.data?.toString()) }

  /** React Native's rule (IntentModule.getInitialURL): the data of a VIEW or NDEF_DISCOVERED intent, else none. */
  @JvmStatic
  internal fun of(action: String?, data: String?): String? = if (data != null && (action == ACTION_VIEW || action == ACTION_NDEF_DISCOVERED)) data else null

  /** android.content.Intent.ACTION_VIEW and android.nfc.NfcAdapter.ACTION_NDEF_DISCOVERED (constants, inlined). */
  internal const val ACTION_VIEW: String = "android.intent.action.VIEW"
  internal const val ACTION_NDEF_DISCOVERED: String = "android.nfc.action.NDEF_DISCOVERED"

  /** Tests. */
  @JvmStatic
  internal fun resetForTesting() {
    url = null
  }
}

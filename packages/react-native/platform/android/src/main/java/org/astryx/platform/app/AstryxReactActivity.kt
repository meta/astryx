// Copyright (c) Meta Platforms, Inc. and affiliates.

// The main activity of a generated app shell (docs/architecture/app-shell.md §2.4): what the hand-written MainActivity
// of a React Native 0.88 template app did, as a platform class a shell subclasses with one generated line
// (`class MainActivity : AstryxReactActivity()`).
//
// Revision 2 (Android 16 back): an AppCompatActivity that does ReactActivity's job itself — it holds React Native's
// ReactActivityDelegate and forwards every lifecycle, key, intent, permission, focus and configuration call to it,
// exactly as ReactActivity 0.88 does (AstryxReactActivityTest compares the two class by class, so an RN upgrade
// that adds a forwarded call fails the build until it is copied here) — but registers ONE back callback of its own,
// enabled only while JavaScript can consume back (AstryxBack.setRootBackEnabled: a back consumer, a BackHandler
// listener, or a navigator that can go back). ReactActivity's own callback is private and always enabled on API 36, so
// with it the system never plays its back-to-home animation at the root; with nothing to consume, this callback is off
// and the system owns the gesture (from API 31, where the system backgrounds a launcher-opened root; below it the
// callback stays on and invokeDefaultOnBackPressed moves the task to the back: RootBackGate). Until JavaScript first says (and after its runtime goes away) the callback is on, as
// ReactActivity's is: JavaScript that predates the gate still gets every back press. Back only ever arrives through the
// OnBackPressedDispatcher (no onBackPressed override, no back-key listener). The design: native-stack design note §4.1.2.
// A hardware keyboard's Escape that no view handled reaches onKeyDown / onKeyUp after React Native's keys and is the same
// press as Back when something in the app takes it (AstryxDialogBack.MainWindowEscape); React Native's default back for
// that exact press is dropped, so Escape never leaves the app.
// The software keyboard's press: while the IME is up, the callback only hides it and keeps the focused field focused,
// as the IME's own back does (AstryxImeBack). The callback can be asked before the IME's own (it is re-registered as the
// newest when it turns on after the keyboard showed, e.g. a search's back consumer registering on focus), and
// JavaScript's keyboard rule could only hide the IME with Keyboard.dismiss(), which also blurs the field: an empty
// header search then ended on the first press instead of the second.
//
// Kept from revision 1:
// - the module: the `<application>` meta-data `org.astryx.platform.launchModule`, or the `AstryxLaunchModule` intent
//   extra when `….launchModules` lists it (AstryxLaunchModules; a shipped shell has no list);
// - react-native-screens' fragment factory before super.onCreate, while the navigation capability is on
//   react-native-screens (its README asks for it, so a process Android restores does not crash on fragments it cannot
//   recreate); found by name, so an app without it links nothing extra;
// - React Native's delegate with the New Architecture on (ReactActivityDelegate's own default).
//
// The theme: AppCompatActivity needs the activity's theme to descend from Theme.AppCompat (a Material Components or
// Material 3 theme does), or it throws in onCreate. The generated shell's AppTheme is checked by `shell` and
// `shell --check`; a hand-written MainActivity on this base gets a log line naming the cause before that throw.
//
// A font-size change handled in place (`fontScale` in the activity's configChanges, which the config plugin writes for
// `android.fontScaleInPlace`) is finished by core's AstryxFontScale hook, a process-start step, for any activity.
package org.astryx.platform.app

import android.app.Activity
import android.content.Intent
import android.content.res.Configuration
import android.os.Build
import android.os.Bundle
import android.util.Log
import android.view.KeyEvent
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.fragment.app.FragmentFactory
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.ReactDelegate
import com.facebook.react.ReactHost
import com.facebook.react.modules.core.DefaultHardwareBackBtnHandler
import com.facebook.react.modules.core.PermissionAwareActivity
import com.facebook.react.modules.core.PermissionListener
import org.astryx.platform.AstryxDialogBack
import org.astryx.platform.AstryxPlatformInitializer
import org.astryx.platform.AstryxPlatformRegistry
import org.astryx.platform.ComponentRevision
import org.astryx.platform.appearance.AstryxLaunchLinkAppearance

public open class AstryxReactActivity : AppCompatActivity(), DefaultHardwareBackBtnHandler, PermissionAwareActivity {
  public companion object {
    /** The behaviour revision of the shell classes (AstryxPlatformInfo.components: `AstryxReactActivity`). */
    public const val REVISION: Int = 1
    private const val PLACEHOLDER_MODULE = "main"
    private const val TAG = "AstryxPlatform"
    private const val SCREENS_FRAGMENT_FACTORY = "com.swmansion.rnscreens.fragment.restoration.RNScreensFragmentFactory"
    @Volatile private var registered = false

    /** react-native-screens' fragment factory when that library is linked, else null. */
    @JvmStatic
    internal fun screensFragmentFactory(): FragmentFactory? =
        runCatching { Class.forName(SCREENS_FRAGMENT_FACTORY).getDeclaredConstructor().newInstance() as? FragmentFactory }.getOrNull()

    private fun registerRevision() {
      if (registered) return
      synchronized(this) {
        if (registered) return
        AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.COMPONENT_REVISION, ComponentRevision("AstryxReactActivity", REVISION))
        registered = true
      }
    }
  }

  /**
   * React Native's delegate, created while the activity is constructed (as ReactActivity creates it), before the
   * activity has a context or an intent: its module name is read later, when the app loads.
   */
  private val delegate: ReactActivityDelegate = createReactActivityDelegate()

  /** What JavaScript last said about the root (null: it has not, so back goes to it as ReactActivity sends it). */
  private var jsCanConsumeBack: Boolean? = null

  /** Escape in the main window: the same press as Back when something in the app takes it (AstryxDialogBack). */
  private val mainWindowEscape = AstryxDialogBack.MainWindowEscape(this) { jsCanConsumeBack == true }

  /** Drops React Native's default back for an unfinished Escape press only (JavaScript took none of it). */
  private val escapeDefault = AstryxDialogBack.EscapeDefaultGate()

  /** The one back callback: React Native's back handling (BackHandler → the library's BackRegistry → the navigators). */
  private val jsBackCallback =
      object : OnBackPressedCallback(RootBackGate.enabled(null)) {
        override fun handleOnBackPressed() {
          val press = escapeDefault.pressStarted(isEscape = mainWindowEscape.isDispatching)
          // The keyboard's press: hide the IME, keep the focus, reach nothing in JavaScript (the IME's own back).
          if (AstryxImeBack.hideIfVisible(window)) {
            escapeDefault.pressFinished(press)
          } else if (!delegate.onBackPressed()) {
            // No React instance yet (still loading): nothing in JavaScript can take it; the system finishes.
            invokeDefaultOnBackPressed()
            escapeDefault.pressFinished(press)
          } else {
            // JavaScript has the press. A default it sends for it travels JS queue -> native modules queue (the
            // invokeDefaultBackPressHandler call, flushed at the end of the JS batch that handled the event) -> this
            // thread. The finish takes the same three hops, so it lands behind that default on each queue:
            // - the JS queue: runs after the batch that handled the event (its native calls are already enqueued);
            // - the native modules queue: runs after invokeDefaultBackPressHandler, which posts the default here;
            // - this thread: runs after that posted default.
            // If a hop cannot be posted the press finishes now: a miss is the old behaviour (Escape's default leaves).
            val context = delegate.currentReactContext
            val jsQueue = context?.jsMessageQueueThread
            val nativeModulesQueue = context?.nativeModulesMessageQueueThread
            val finish = Runnable { escapeDefault.pressFinished(press) }
            val posted =
                jsQueue != null &&
                    nativeModulesQueue != null &&
                    jsQueue.runOnQueue { if (!nativeModulesQueue.runOnQueue { runOnUiThread(finish) }) runOnUiThread(finish) }
            if (!posted) escapeDefault.pressFinished(press)
          }
        }
      }

  /**
   * AstryxBack (the app runtime's module, never a namespaced runtime's): whether JavaScript can consume back at the root
   * now; null when its runtime went away (back goes to the next one as ReactActivity sends it). Main thread.
   */
  internal fun setJsCanConsumeBack(value: Boolean?) {
    jsCanConsumeBack = value
    jsBackCallback.isEnabled = RootBackGate.enabled(value)
  }

  /** Names the cause before AppCompatActivity throws on a theme that is not Theme.AppCompat's (a hand-written activity). */
  private fun logIfNotAppCompatTheme() {
    val attributes = obtainStyledAttributes(androidx.appcompat.R.styleable.AppCompatTheme)
    val appCompat = attributes.hasValue(androidx.appcompat.R.styleable.AppCompatTheme_windowActionBar)
    attributes.recycle()
    if (!appCompat) Log.e(TAG, "AstryxReactActivity is an AppCompatActivity: the activity's theme must descend from Theme.AppCompat (or MaterialComponents / Material3). The generated shell's AppTheme does; check a hand-written theme.")
  }

  /** Whether the back callback is enabled now (tests, the status screen). */
  internal fun isJsBackEnabled(): Boolean = jsBackCallback.isEnabled

  override fun onCreate(savedInstanceState: Bundle?) {
    registerRevision()
    screensFragmentFactory()?.let { supportFragmentManager.fragmentFactory = it }
    logIfNotAppCompatTheme()
    // The launch URL for JavaScript's synchronous read (AstryxLaunch.initialURL), before React Native can load the app.
    AstryxLaunchUrl.capture(intent)
    // A launch link's appearance (the app's opt-in `appearance.launchLinkParameter`), before AppCompat builds this
    // activity's configuration in super.onCreate: the first frame is in the link's mode (this run only, nothing saved).
    // Once per launch: a recreated or restored activity (savedInstanceState) keeps its intent, and re-applying it would
    // undo a later setOverride (an app without `uiMode` in configChanges is recreated by a saved change).
    if (savedInstanceState == null) AstryxLaunchLinkAppearance.apply(this, intent)
    super.onCreate(savedInstanceState)
    delegate.onCreate(savedInstanceState)
    // The system's launch window stays until JavaScript lays out the first content (or a time bound), not only until the
    // empty React root draws (AstryxLaunchHold: no page-fill gap between the splash and the first screen).
    AstryxLaunchHold.install(this, restored = savedInstanceState != null)
    // The status and navigation bar glyphs in the app's appearance from the first frame (AstryxShellHooks, shared with the
    // app-lifecycle host).
    AstryxShellHooks.activityCreated(this)
    // JavaScript's root back word reaches this activity's callback (AstryxBackModule → AstryxRootBack).
    AstryxRootBack.register(this, ::setJsCanConsumeBack)
    // Added on every API level and target: below API 36 the system's back still reaches the dispatcher through
    // ComponentActivity.onBackPressed, so this callback is the one path there too.
    onBackPressedDispatcher.addCallback(this, jsBackCallback)
  }

  override fun onPause() {
    super.onPause()
    delegate.onPause()
  }

  override fun onResume() {
    super.onResume()
    delegate.onResume()
  }

  override fun onDestroy() {
    super.onDestroy()
    delegate.onDestroy()
    AstryxRootBack.unregister(this)
    AstryxLaunchHold.activityDestroyed(this)
  }

  /** React Native's delegate (as ReactActivity.getReactActivityDelegate). */
  public fun getReactActivityDelegate(): ReactActivityDelegate = delegate

  /** React Native's ReactDelegate (as ReactActivity.getReactDelegate). */
  public fun getReactDelegate(): ReactDelegate? = (delegate as? Delegate)?.reactDelegateOrNull()

  @Deprecated("Deprecated in Java")
  override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
    @Suppress("DEPRECATION") super.onActivityResult(requestCode, resultCode, data)
    delegate.onActivityResult(requestCode, resultCode, data)
  }

  // Escape after React Native's own keys: a subclass whose onKeyDown handles Escape before calling super keeps it.
  override fun onKeyDown(keyCode: Int, event: KeyEvent): Boolean = delegate.onKeyDown(keyCode, event) || mainWindowEscape.onKey(event) || super.onKeyDown(keyCode, event)

  override fun onKeyUp(keyCode: Int, event: KeyEvent): Boolean = delegate.onKeyUp(keyCode, event) || mainWindowEscape.onKey(event) || super.onKeyUp(keyCode, event)

  override fun onKeyLongPress(keyCode: Int, event: KeyEvent): Boolean = delegate.onKeyLongPress(keyCode, event) || super.onKeyLongPress(keyCode, event)

  /**
   * JavaScript did not handle a back press (every BackHandler listener returned false): the next enabled callback takes
   * it, else the system (RootBackGate: from API 31 it backgrounds a launcher-opened root; below, this method moves the
   * task back). This callback is off for that one press and then back to the gate's state.
   */
  override fun invokeDefaultOnBackPressed() {
    // The main window's Escape that JavaScript did not take: nothing happens (Back here would leave the app).
    if (!escapeDefault.dropDefault()) {
      jsBackCallback.isEnabled = false
      // Below Android 12, when no other callback takes the press (a fragment back stack, an app's own callback), the
      // system would finish the activity: move the task to the back instead, as API 31 does for the root.
      // moveTaskToBack(false) declines when this activity is not the task's root; then the dispatcher has it.
      val movedBack = RootBackGate.moveTaskBackAtRoot(otherCallbackEnabled = onBackPressedDispatcher.hasEnabledCallbacks()) && moveTaskToBack(false)
      if (!movedBack) onBackPressedDispatcher.onBackPressed()
      jsBackCallback.isEnabled = RootBackGate.enabled(jsCanConsumeBack)
    }
  }

  override fun onNewIntent(intent: Intent) {
    // A warm link's appearance, as at launch (AstryxLaunchLinkAppearance; nothing without the app's opt-in).
    AstryxLaunchLinkAppearance.apply(this, intent)
    if (!delegate.onNewIntent(intent)) super.onNewIntent(intent)
  }

  override fun onUserLeaveHint() {
    super.onUserLeaveHint()
    delegate.onUserLeaveHint()
  }

  override fun requestPermissions(permissions: Array<String>, requestCode: Int, listener: PermissionListener?) {
    delegate.requestPermissions(permissions, requestCode, listener)
  }

  @Deprecated("Deprecated in Java")
  override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<String>, grantResults: IntArray) {
    @Suppress("DEPRECATION") super.onRequestPermissionsResult(requestCode, permissions, grantResults)
    delegate.onRequestPermissionsResult(requestCode, permissions, grantResults)
  }

  /**
   * The window's focus reaches React only once its context exists (WindowFocusForwarding). The window gains focus at a
   * cold start before the React instance has loaded; React Native's host then reports a soft exception and drops the
   * change. Nothing in React listens before the context exists (AppState registers its focus listener with the context),
   * so dropping the change early is what already happened, without the report: as React Native's delegate does on the
   * legacy architecture, which forwards only while an instance exists.
   */
  override fun onWindowFocusChanged(hasFocus: Boolean) {
    super.onWindowFocusChanged(hasFocus)
    if (WindowFocusForwarding.forwards(delegate.reactHost)) delegate.onWindowFocusChanged(hasFocus)
  }

  override fun onConfigurationChanged(newConfig: Configuration) {
    super.onConfigurationChanged(newConfig)
    delegate.onConfigurationChanged(newConfig)
    // `uiMode` is the activity's own (configChanges): a live light/dark switch re-themes nothing, so both bars' glyphs follow here.
    AstryxShellHooks.configurationChanged(this, newConfig)
  }

  /** React Native's host (as ReactActivity.getReactHost). */
  protected open fun getReactHost(): ReactHost? = delegate.reactHost

  /** Loads `appKey` into the activity's root view (as ReactActivity.loadApp). */
  protected fun loadApp(appKey: String) {
    (delegate as? Delegate)?.load(appKey)
  }

  /**
   * React Native reads this while the activity is constructed (the delegate is a field), before the activity has a
   * context or an intent: a placeholder. The delegate below answers the real name when the app loads.
   */
  protected open fun getMainComponentName(): String = PLACEHOLDER_MODULE

  /** The shell's module (its meta-data); for a shell the generator did not write, the package's last segment stands in. */
  private fun defaultModuleName(): String =
      AstryxLaunchModules.choose(AstryxPlatformInitializer.appMetaData(this, AstryxLaunchModules.MODULE_META), emptyList(), null)
          ?: packageName.substringAfterLast('.')

  /** Called while the activity is constructed (as ReactActivity's); override for a custom delegate. */
  protected open fun createReactActivityDelegate(): ReactActivityDelegate = Delegate(this, getMainComponentName())

  /**
   * React Native's ReactActivityDelegate on a plain Activity (its DefaultReactActivityDelegate takes only a
   * ReactActivity and adds nothing else in 0.88: the New Architecture is the delegate's own default). The module name
   * is chosen when the app loads (onCreate), with the activity's context and intent at hand.
   */
  @Suppress("DEPRECATION")
  private class Delegate(private val activity: AstryxReactActivity, placeholder: String) : ReactActivityDelegate(activity as Activity, placeholder) {
    override fun getMainComponentName(): String {
      val default = activity.defaultModuleName()
      val allowed = AstryxLaunchModules.parseList(AstryxPlatformInitializer.appMetaData(activity, AstryxLaunchModules.MODULES_META))
      val requested = AstryxLaunchModules.requested(AstryxPlatformInitializer.appMetaData(activity, AstryxLaunchModules.EXTRAS_META)) { name -> activity.intent?.getStringExtra(name) }
      val chosen = AstryxLaunchModules.choose(default, allowed, requested) ?: default
      // A testing shell's operator asked for a module this build does not list (or a shipped shell lists none): say so,
      // or the default runs with no clue why. The requested name is the operator's own extra, not user data.
      if (requested != null && requested != chosen) Log.i(TAG, "launch module $requested is not listed in the launchModules meta-data; running $chosen")
      return chosen
    }

    fun reactDelegateOrNull(): ReactDelegate? = reactDelegate

    fun load(appKey: String) = loadApp(appKey)
  }
}

/**
 * Whether a window focus change goes on to React (pure; JVM-tested): always without a React host (the delegate's legacy
 * path checks for an instance itself), and with one only once its React context exists.
 */
internal object WindowFocusForwarding {
  fun forwards(host: ReactHost?): Boolean = forwards(hostPresent = host != null, contextReady = host?.currentReactContext != null)

  fun forwards(hostPresent: Boolean, contextReady: Boolean): Boolean = !hostPresent || contextReady
}

/**
 * The root back gate's one rule (pure; JVM-tested): JavaScript's last word, and on until it has spoken — from Android 12
 * (API 31) only. From API 31 a back press nothing in the app takes goes to the system, which moves the task to the back
 * (the activity stays, with its state) when the activity is the root of a task opened from the launcher, and plays the
 * back-to-home animation where predictive back is on; a task opened another way (a link, `adb shell am start`) is
 * finished there, as in any Android app. Below API 31 the system would finish the activity whatever opened it, so the
 * callback stays on and a press JavaScript does not take reaches `invokeDefaultOnBackPressed`, which moves the task to
 * the back as API 31 does when no other back callback is enabled (a fragment back stack or an app's own callback still
 * takes it first): the generated shell's activity; an app's own activity may move the task back there too.
 */
internal object RootBackGate {
  /** Whether the system itself backgrounds the app at the root (Android 12, API 31, and later). */
  fun systemBackgroundsAtRoot(sdk: Int = Build.VERSION.SDK_INT): Boolean = sdk >= Build.VERSION_CODES.S

  fun enabled(jsCanConsumeBack: Boolean?, sdk: Int = Build.VERSION.SDK_INT): Boolean = !systemBackgroundsAtRoot(sdk) || (jsCanConsumeBack ?: true)

  /** A press JavaScript did not take: whether the shell moves the task back itself (below API 31, nothing else takes it). */
  fun moveTaskBackAtRoot(otherCallbackEnabled: Boolean, sdk: Int = Build.VERSION.SDK_INT): Boolean = !systemBackgroundsAtRoot(sdk) && !otherCallbackEnabled
}

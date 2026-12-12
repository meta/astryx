// Copyright (c) Meta Platforms, Inc. and affiliates.

// The app-shell hooks for a React Native activity the platform did not write: any `ReactActivity` (a hand-made
// project's MainActivity, a framework's generated one) instead of the generated shell's AstryxReactActivity /
// AstryxReactApplication. What those classes do in their own lifecycle methods runs here, driven by the process's
// activity lifecycle callbacks (AstryxAppLifecycle, installed by core's initializer), so the app's own classes need no
// edit. Internal: AstryxAppLifecycle is its one caller. Never attached to the generated shell's activity
// (AstryxShellHooks.isPlatformShell), and the per-process step declines under the generated shell's application
// (AstryxShellHooks.isPlatformApplication): nothing runs twice.
//
// Per activity (one host per activity):
// - The saved light/dark choice (AstryxAppearanceWork.reapplySaved): core's process-start step set it before the first
//   configuration, but the host's own code may set another default night mode later in the activity's onCreate (an app
//   config's interface style applied by a host library, a theme library), which replaces it. Set again when the
//   activity is created, once more at the front of the main queue and after its onCreate returned (API 29+), before
//   the first frame is drawn; nothing saved → nothing set. On API 31+ the choice is also the app's night mode with the
//   system (AstryxApplicationNightMode), so a host's "follow the system" already resolves to it (the reapply then
//   changes nothing) and the system's launch window is drawn in it.
// - Both bars' glyphs in the app's appearance (AstryxShellHooks.activityCreated) once the window has its decor (after
//   onCreate when it does, else on the first frame after the activity sets its content view: the host never creates the
//   decor itself), again after the window's own set-up has run (a post), and at every configuration change
//   (ComponentActivity's configuration listener; the activity handles `uiMode` itself).
// - The root back gate (AstryxRootBack; native-stack design note §4.1.2): React Native's ReactActivity registers one back
//   callback, always enabled at target SDK 36, so the system never plays its back-to-home animation at the root. When
//   JavaScript says nothing can consume back, the host turns that callback off (found by name, ReactActivity's
//   `mBackPressedCallback`, kept by name in a minified app by consumer-rules.pro; AstryxAppLifecycleTest pins the name,
//   so a React Native that renames it fails the build) and on again when something can. ReactActivity turns its
//   callback back on after a press it handed to the system (invokeDefaultOnBackPressed), which leaves the activity: the
//   gate is applied again whenever the activity resumes or pauses. Without the field the gate is skipped (one log line)
//   and back works as React Native's. From API 31 only (RootBackGate): below it the system finishes an activity at the
//   root, so React Native's callback stays on and the press reaches the activity's invokeDefaultOnBackPressed (an app's
//   own activity may move the task to the back there).
// - The software keyboard's press (AstryxImeBack): one callback of the host's on the activity's OnBackPressedDispatcher,
//   the newest (added at the first resume, after React Native's), enabled only while the IME shows: it hides the keyboard
//   and keeps the focused field focused, as the IME's own back does, instead of a JavaScript back consumer that
//   registered on focus taking the press.
// - The launch URL (AstryxLaunchUrl, for AstryxLaunch.initialURL) when the activity is created, and the launch hold
//   (AstryxLaunchHold) once the activity has its content view (not for a restored activity), as the generated shell's
//   activity does.
// - The launch-argument module selection the generated shell makes (AstryxLaunchModules), before React Native loads
//   (API 29+: the activity's pre-create callback, after the activity has its intent and before its onCreate): in a test
//   build whose manifest lists launch modules (`org.astryx.platform.launchModules`, written by the shell generator or the
//   config plugin with a profile applied), a listed module an intent extra names (`AstryxLaunchModule` or an alias
//   `….launchModuleExtras` lists) replaces the module the activity's delegate was created with: React Native's
//   ReactActivityDelegate keeps it in `mMainComponentName` (pinned by AstryxAppLifecycleTest; kept by name in a minified
//   app by consumer-rules.pro), set on the activity's delegate and on a delegate it wraps (found by type). No extra, an
//   unlisted module, a shipped build with no list, API 28 or lower: nothing changes.
// Per process: the app's image pipeline once Application.onCreate has run (AstryxShellHooks.applicationCreated), before
// the first React Native activity's onCreate.
//
// Not carried, by design: the default launch module (the activity runs the module its delegate names), react-native-screens'
// fragment factory (the generated shell's activity sets it before its own super.onCreate; a host's activity that restores
// fragments sets its own), the shell revision (`AstryxReactActivity` in AstryxPlatformInfo.components names the generated
// class, which is not running), a launch font warm-up (the Android shell has none).
package org.astryx.platform.app

import android.app.Activity
import android.app.Application
import android.content.res.Configuration
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.util.Log
import android.view.Choreographer
import android.view.ViewTreeObserver
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.core.util.Consumer
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import org.astryx.platform.AstryxPlatformInitializer
import org.astryx.platform.appearance.AstryxAppearanceWork

internal class AstryxAppLifecycleHost(private val activity: Activity, private val sdk: Int = Build.VERSION.SDK_INT) {
  internal companion object {
    private const val TAG = "AstryxPlatform"
    /** ReactActivity's back callback (RN 0.88: a private final OnBackPressedCallback, always enabled at target SDK 36). */
    const val REACT_BACK_CALLBACK_FIELD = "mBackPressedCallback"
    @Volatile private var loggedNoReactCallback = false

    /** Whether the per-process step ran (or declined) in this process. Main thread. */
    private var applicationStepRan = false

    /** The process's hook, once: the app's image pipeline, unless the generated shell's application runs it itself. */
    @JvmStatic
    fun applicationCreated(application: Application) {
      if (applicationStepRan) return
      applicationStepRan = true
      if (AstryxShellHooks.isPlatformApplication(application)) {
        Log.i(TAG, "app lifecycle: the generated shell's application runs the hooks (inert)")
        return
      }
      AstryxShellHooks.applicationCreated(application)
      Log.i(TAG, "app lifecycle: application hooks on")
    }

    /** Tests: forget the per-process step. */
    internal fun resetApplicationStepForTesting() {
      applicationStepRan = false
    }

    /** Whether the host attaches to [activity]: a React Native activity the platform did not write. */
    @JvmStatic
    fun attaches(activity: Activity?): Boolean = activity is ReactActivity && !AstryxShellHooks.isPlatformShell(activity)

    /** React Native's ReactActivityDelegate field for the module it loads (RN 0.88: a private final String). */
    const val MAIN_COMPONENT_FIELD = "mMainComponentName"

    /** Tests: the `<application>` meta-data reader (JVM tests have no package manager). Null: the app's own. */
    @Volatile internal var metaDataForTesting: ((Activity, String) -> String?)? = null

    private fun metaData(activity: Activity, key: String): String? = metaDataForTesting?.invoke(activity, key) ?: AstryxPlatformInitializer.appMetaData(activity, key)

    /** The listed module the activity's intent extra picks (AstryxLaunchModules), or null: keep the delegate's module. */
    @JvmStatic
    fun requestedLaunchModule(activity: Activity): String? {
      if (AstryxShellHooks.isPlatformShell(activity)) return null
      val allowed = AstryxLaunchModules.parseList(metaData(activity, AstryxLaunchModules.MODULES_META))
      val requested = AstryxLaunchModules.requested(metaData(activity, AstryxLaunchModules.EXTRAS_META)) { name -> activity.intent?.getStringExtra(name) }
      val chosen = AstryxLaunchModules.chooseForForeignShell(allowed, requested)
      // An operator asked for a module this build does not list (or a shipped build lists none): say so. The name is the
      // operator's own extra, not user data.
      if (requested != null && chosen == null) Log.i(TAG, "app lifecycle: launch module $requested is not listed in the launchModules meta-data; running the activity's module")
      return chosen
    }

    /**
     * Before React Native loads: the module [delegate] (the activity's delegate, which may wrap another) loads becomes the
     * listed module the intent extra picks, set on the delegate it wraps and on [delegate] itself. Returns the module set,
     * or null when nothing changed (no pick, or this React Native keeps the name elsewhere: one log line).
     */
    @JvmStatic
    fun selectLaunchModule(activity: Activity, delegate: Any): String? {
      val module = requestedLaunchModule(activity) ?: return null
      val targets = listOfNotNull(wrappedDelegate(delegate), delegate).filter { MAIN_COMPONENT_OWNER.isInstance(it) }.distinct()
      var set = false
      for (target in targets) if (setMainComponentName(target, module)) set = true
      if (set) Log.i(TAG, "app lifecycle: launch module $module (intent extra)") else Log.w(TAG, "app lifecycle: could not set the launch module $module; running the activity's module")
      return if (set) module else null
    }

    /** The selection for a React Native activity, from its delegate (created while the activity was constructed). */
    @JvmStatic
    fun selectLaunchModule(activity: ReactActivity): String? {
      val delegate = runCatching { activity.reactActivityDelegate }.getOrNull() ?: return null
      return selectLaunchModule(activity, delegate)
    }

    private val MAIN_COMPONENT_OWNER: Class<*> = ReactActivityDelegate::class.java

    /** The ReactActivityDelegate a delegate holds in one of its own fields (a wrapping delegate), if any. */
    @JvmStatic
    fun wrappedDelegate(wrapper: Any): Any? {
      var type: Class<*>? = wrapper.javaClass
      while (type != null && type != MAIN_COMPONENT_OWNER && type != Any::class.java) {
        for (field in type.declaredFields) {
          if (java.lang.reflect.Modifier.isStatic(field.modifiers) || !MAIN_COMPONENT_OWNER.isAssignableFrom(field.type)) continue
          val value = runCatching { field.isAccessible = true; field.get(wrapper) }.getOrNull()
          if (value != null && value !== wrapper) return value
        }
        type = type.superclass
      }
      return null
    }

    /** Sets ReactActivityDelegate's module field on [target]; false when it has none by that name or refuses the write. */
    @JvmStatic
    fun setMainComponentName(target: Any, module: String): Boolean {
      val field = runCatching { MAIN_COMPONENT_OWNER.getDeclaredField(MAIN_COMPONENT_FIELD) }.getOrNull() ?: return false
      return runCatching {
        field.isAccessible = true
        try {
          field.set(target, module)
        } catch (refused: IllegalAccessException) {
          // A runtime that refuses a final field even when accessible: clear the flag on this Field object, then set it.
          val flags = Class.forName("java.lang.reflect.Field").getDeclaredField("accessFlags")
          flags.isAccessible = true
          flags.setInt(field, field.modifiers and java.lang.reflect.Modifier.FINAL.inv())
          field.set(target, module)
        }
        field.get(target) == module
      }.getOrDefault(false)
    }

    /** ReactActivity's back callback on [activity] (any subclass), or null when this React Native has none by that name. */
    @JvmStatic
    fun reactBackCallback(activity: Activity): OnBackPressedCallback? {
      var type: Class<*>? = activity.javaClass
      while (type != null) {
        val field = runCatching { type.getDeclaredField(REACT_BACK_CALLBACK_FIELD) }.getOrNull()
        if (field != null) return runCatching { field.isAccessible = true; field.get(activity) as? OnBackPressedCallback }.getOrNull()
        type = type.superclass
      }
      return null
    }
  }

  /** False for the generated shell's activity (it runs the hooks itself): then nothing below runs. */
  val active: Boolean = !AstryxShellHooks.isPlatformShell(activity)

  /** What JavaScript last said about the root (null: it has not, so React Native's callback stays on). */
  private var jsCanConsumeBack: Boolean? = null
  private var reactCallback: OnBackPressedCallback? = null
  private var imeCallbackAdded = false
  private var imeWatched = false
  private var contentSeen = false
  private var destroyed = false
  private val main = Handler(Looper.getMainLooper())

  /** The keyboard's press: enabled only while the IME shows (imeWatcher). */
  private val imeCallback =
      object : OnBackPressedCallback(false) {
        override fun handleOnBackPressed() {
          if (!AstryxImeBack.hideIfVisible(activity.window)) {
            // The keyboard went between the last layout and this press: hand it on as if this callback were off.
            isEnabled = false
            (activity as? ComponentActivity)?.onBackPressedDispatcher?.onBackPressed()
          }
        }
      }

  private val imeWatcher = ViewTreeObserver.OnGlobalLayoutListener { imeCallback.isEnabled = imeVisible() }

  private val configurationListener = Consumer<Configuration> { configuration -> AstryxShellHooks.configurationChanged(activity, configuration) }

  /** Until the activity has its content view: checked at each frame start, before that frame's layout and drawing. */
  private val contentWatcher =
      object : Choreographer.FrameCallback {
        override fun doFrame(frameTimeNanos: Long) {
          if (destroyed || contentSeen) return
          if (!checkContent()) Choreographer.getInstance()?.postFrameCallback(this)
        }
      }

  private fun imeVisible(): Boolean {
    val decor = activity.window?.peekDecorView() ?: return false
    return ViewCompat.getRootWindowInsets(decor)?.isVisible(WindowInsetsCompat.Type.ime()) == true
  }

  /** Whether the activity was restored (saved state): no launch hold then (AstryxLaunchHold). */
  internal var restored: Boolean = false
    private set
  private var holdTried = false

  /** The activity's onCreate is running (its own callbacks ran: React Native has not loaded yet). */
  fun onCreate(restored: Boolean = false) {
    if (!active) {
      Log.i(TAG, "app lifecycle: the generated shell's activity runs the hooks (inert)")
      return
    }
    this.restored = restored
    // The launch URL for JavaScript's synchronous read (AstryxLaunch.initialURL).
    AstryxLaunchUrl.capture(activity.intent)
    // The saved light/dark choice over whatever the host's own onCreate sets: now, and once the rest of onCreate has run,
    // before the first frame.
    AstryxAppearanceWork.reapplySaved(activity)
    main.postAtFrontOfQueue { if (!activity.isFinishing) AstryxAppearanceWork.reapplySaved(activity) }
    (activity as? ComponentActivity)?.addOnConfigurationChangedListener(configurationListener)
    reactCallback = reactBackCallback(activity)
    if (reactCallback == null && !loggedNoReactCallback) {
      loggedNoReactCallback = true
      Log.w(TAG, "app lifecycle: React Native's activity back callback was not found; the root back gate is off (back works as React Native's)")
    }
    AstryxRootBack.register(activity, ::setJsCanConsumeBack)
    // The bars and the launch hold once the activity has its content view (never created here: a decor installed early
    // would lay the window out before React Native is ready).
    if (!checkContent()) Choreographer.getInstance()?.postFrameCallback(contentWatcher)
    Log.i(TAG, "app lifecycle: activity hooks on")
  }

  /** The activity's onCreate returned (API 29+): the saved choice once more, and the content view if it is set now. */
  fun onPostCreate() {
    if (!active) return
    AstryxAppearanceWork.reapplySaved(activity)
    checkContent()
  }

  /** True once the activity has its content view: the bars, the keyboard watcher and the launch hold, once. */
  internal fun checkContent(): Boolean {
    if (contentSeen) return true
    if (activity.window?.peekDecorView() == null || activity.findViewById<android.view.View>(android.R.id.content) == null) return false
    contentSeen = true
    onContentChanged()
    return true
  }

  /** The activity set its content view (the decor exists now): the bars in the app's appearance before its first frame. */
  private fun onContentChanged() {
    applyBars()
    watchIme()
    installLaunchHold()
  }

  /**
   * The launch hold (AstryxLaunchHold), once, as soon as the activity has its content view: the system's launch window
   * (a splash library's splash on API 31+ included) stays until JavaScript lays out the first content or the bound
   * passes. It composes with any other hold the host keeps on the same window.
   */
  private fun installLaunchHold() {
    if (holdTried) return
    holdTried = true
    AstryxLaunchHold.install(activity, restored)
  }

  /** The keyboard watcher on the decor once it exists (peeked: never created here). */
  private fun watchIme() {
    if (imeWatched) return
    val observer = activity.window?.peekDecorView()?.viewTreeObserver ?: return
    observer.addOnGlobalLayoutListener(imeWatcher)
    imeWatched = true
  }

  /** Both bars now, and again after the window's own set-up queued behind this call (edge-to-edge) has run. */
  private fun applyBars() {
    AstryxShellHooks.activityCreated(activity)
    activity.window?.peekDecorView()?.post { if (!activity.isDestroyed) AstryxShellHooks.activityCreated(activity) }
  }

  fun onResume() {
    if (!active) return
    checkContent()
    val component = activity as? ComponentActivity
    if (!imeCallbackAdded && component != null) {
      // Added after React Native's own (ReactActivity adds it in onCreate), so it is asked first while it is on.
      component.onBackPressedDispatcher.addCallback(component, imeCallback)
      imeCallbackAdded = true
    }
    watchIme()
    applyGate()
  }

  /** Leaving the screen (a press React Native handed on moves the task back): the gate again once that press is done. */
  fun onPause() {
    if (!active) return
    main.post { if (!destroyed) applyGate() }
  }

  fun onDestroy() {
    if (!active) return
    destroyed = true
    Choreographer.getInstance()?.removeFrameCallback(contentWatcher)
    (activity as? ComponentActivity)?.removeOnConfigurationChangedListener(configurationListener)
    if (imeWatched) activity.window?.peekDecorView()?.viewTreeObserver?.let { if (it.isAlive) it.removeOnGlobalLayoutListener(imeWatcher) }
    AstryxRootBack.unregister(activity)
    AstryxLaunchHold.activityDestroyed(activity)
  }

  /** AstryxBackModule's word, through AstryxRootBack. Main thread. */
  internal fun setJsCanConsumeBack(value: Boolean?) {
    jsCanConsumeBack = value
    applyGate()
  }

  private fun applyGate() {
    reactCallback?.isEnabled = RootBackGate.enabled(jsCanConsumeBack, sdk)
  }

  /** Tests: whether the keyboard callback is on, and React Native's callback as the gate left it. */
  internal fun isImeCallbackEnabled(): Boolean = imeCallback.isEnabled

  internal fun reactCallbackEnabled(): Boolean? = reactCallback?.isEnabled
}

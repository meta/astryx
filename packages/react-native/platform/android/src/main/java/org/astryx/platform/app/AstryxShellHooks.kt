// Copyright (c) Meta Platforms, Inc. and affiliates.

// The app-shell hooks, one implementation for both hosts that run them (docs/architecture/app-shell.md §2.4):
//
// - the generated shell: AstryxReactActivity and AstryxReactApplication call these from their own lifecycle methods;
// - any other app shell (an app's own MainActivity / MainApplication: a hand-made project, or one a framework generates):
//   the app-lifecycle host (AstryxAppLifecycleHost.kt, driven by core's activity lifecycle callbacks, AstryxAppLifecycle.kt)
//   calls them, and stays off for the generated classes (isPlatformShell / isPlatformApplication), so nothing runs twice.
//
// What runs where (the process-start steps — the saved appearance, the font-scale finish, the plain-http rule, the HTTP
// cache policy — are core's ContentProvider, AstryxPlatformInitializer, which every host runs before Application.onCreate):
// - activityCreated / configurationChanged: the status and navigation bar glyphs in the app's appearance from the first
//   frame and at every configuration change (AstryxStatusBarAppearance); at a live light/dark switch, the theme's window
//   background and the navigation hosts' bars in the new mode (AstryxNightMode), and the bars of the Modal Dialog windows
//   showing on top (sheets, modal routes: AstryxModalWindowBars).
// - applicationCreated: the app's image pipeline (AstryxImagePipeline.setUp), after React Native's native code is loaded.
// - the root back gate and the keyboard's back press: AstryxRootBack (a registry AstryxBackModule applies JavaScript's word
//   through), RootBackGate and AstryxImeBack.
package org.astryx.platform.app

import android.app.Activity
import android.app.Application
import android.content.res.Configuration
import org.astryx.platform.appearance.AstryxModalWindowBars
import org.astryx.platform.appearance.AstryxNightMode
import org.astryx.platform.appearance.AstryxStatusBarAppearance
import org.astryx.platform.images.AstryxImagePipeline

internal object AstryxShellHooks {
  /** Whether [activity] is the generated shell's activity (it runs these hooks itself). */
  fun isPlatformShell(activity: Activity?): Boolean = activity is AstryxReactActivity

  /** Whether [application] is the generated shell's application (it runs these hooks itself). */
  fun isPlatformApplication(application: Application?): Boolean = application is AstryxReactApplication

  /** After the activity's onCreate: both bars' glyphs in the app's appearance (the configuration carries the saved mode). */
  fun activityCreated(activity: Activity) {
    val window = activity.window ?: return
    AstryxStatusBarAppearance.follow(window, activity.resources.configuration)
    AstryxNightMode.activityCreated(activity)
    AstryxModalWindowBars.watch(activity.application)
  }

  /**
   * At every configuration change the activity handles itself (`uiMode` in configChanges): both bars' glyphs follow, and at
   * a light/dark switch the window background and the navigation hosts' bars (AstryxNightMode).
   */
  fun configurationChanged(activity: Activity, configuration: Configuration) {
    val window = activity.window ?: return
    AstryxStatusBarAppearance.follow(window, configuration)
    AstryxNightMode.configurationChanged(activity)
    AstryxModalWindowBars.configurationChanged(activity)
  }

  /** After React Native's native code is loaded (Application.onCreate): the app's image pipeline (opt-out meta-data applies). */
  fun applicationCreated(application: Application) {
    AstryxImagePipeline.setUp(application)
  }
}

/**
 * The root back gate's registry: the activity that holds the app's back callback for the gate, and how to apply
 * JavaScript's word to it (AstryxBackModule: `setRootBackEnabled`). The generated shell's activity registers its own
 * callback; an app's own React Native activity registers the app-lifecycle host's (AstryxAppLifecycleHost). Weak keys: an activity that goes away is
 * forgotten. It also keeps JavaScript's last word per activity, gate or not (`canConsumeBack`): the main window's Escape
 * (AstryxDialogBack.adoptMainWindow) is a back press only when JavaScript said something takes it. Main thread.
 */
internal object AstryxRootBack {
  private val targets = java.util.WeakHashMap<Activity, (Boolean?) -> Unit>()
  private val words = java.util.WeakHashMap<Activity, Boolean>()

  /** Whether JavaScript last said it can consume a back press at the root in [activity] (false when it said nothing). */
  fun canConsumeBack(activity: Activity?): Boolean = answers(activity?.let { words[it] })

  /** JavaScript's last word, or null before its first (or after its runtime went away): only a true takes a press. */
  fun answers(word: Boolean?): Boolean = word == true

  fun register(activity: Activity, apply: (Boolean?) -> Unit) {
    targets[activity] = apply
  }

  fun unregister(activity: Activity) {
    targets.remove(activity)
  }

  /** Applies JavaScript's word (null: withdrawn) to [activity]'s gate; false when it registered none. */
  fun apply(activity: Activity?, value: Boolean?): Boolean {
    if (activity != null) {
      if (value == null) words.remove(activity) else words[activity] = value
    }
    val target = activity?.let { targets[it] } ?: return false
    target(value)
    return true
  }
}

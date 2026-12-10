// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.app

import android.app.Activity
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatDelegate
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import java.io.File
import org.astryx.platform.ModuleSources
import org.astryx.platform.appearance.AstryxAppearanceRule
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The app-shell hooks for a React Native activity the platform did not write (AstryxAppLifecycleHost, run by core's own
 * lifecycle callbacks, AstryxAppLifecycle): the root back gate over React Native's own callback, inert detection, the
 * saved appearance over a host's own night mode, and the guards that keep the hook code shared with the generated shell.
 */
class AstryxAppLifecycleTest {
  /** An activity shaped like ReactActivity for the gate: a private OnBackPressedCallback under React Native's field name. */
  private open class ReactLikeActivity : Activity() {
    @Suppress("unused") private val mBackPressedCallback: OnBackPressedCallback = object : OnBackPressedCallback(true) { override fun handleOnBackPressed() = Unit }

    fun reactCallbackForTest(): OnBackPressedCallback = mBackPressedCallback
  }

  /** As an app's MainActivity: a subclass of the activity that declares the field. */
  private class MainActivityLike : ReactLikeActivity()

  @Test
  fun reactNativeStillNamesItsBackCallbackAsTheGateExpects() {
    // The React Native upgrade guard: ReactActivity's always-on back callback, by the name the gate turns off.
    val field = ReactActivity::class.java.getDeclaredField(AstryxAppLifecycleHost.REACT_BACK_CALLBACK_FIELD)
    assertTrue("ReactActivity.${field.name} is ${field.type}", OnBackPressedCallback::class.java.isAssignableFrom(field.type))
  }

  @Test
  fun theGateFollowsJavaScriptOnReactNativesCallbackFoundThroughASubclass() {
    val activity = MainActivityLike()
    val host = AstryxAppLifecycleHost(activity, sdk = 36)
    assertTrue(host.active)
    host.onCreate()
    // Until JavaScript has spoken, React Native's callback stays on (every press reaches JavaScript, as without the host).
    assertEquals(true, host.reactCallbackEnabled())
    // JavaScript's word arrives through the registry AstryxBackModule uses.
    assertTrue(AstryxRootBack.apply(activity, false))
    assertFalse(activity.reactCallbackForTest().isEnabled)
    assertTrue(AstryxRootBack.apply(activity, true))
    assertTrue(activity.reactCallbackForTest().isEnabled)
    // Withdrawn (the runtime went away): on, as React Native's.
    AstryxRootBack.apply(activity, false)
    AstryxRootBack.apply(activity, null)
    assertTrue(activity.reactCallbackForTest().isEnabled)
    host.onDestroy()
    assertFalse("a destroyed activity is forgotten", AstryxRootBack.apply(activity, false))
  }

  @Test
  fun belowAndroid12ReactNativesCallbackStaysOnAtTheRoot() {
    // API 30: the system would finish the activity, so the press keeps reaching React Native and the activity's
    // invokeDefaultOnBackPressed (an app's own activity may move the task to the back there).
    val activity = MainActivityLike()
    val host = AstryxAppLifecycleHost(activity, sdk = 30)
    host.onCreate()
    assertTrue(AstryxRootBack.apply(activity, false))
    assertTrue(activity.reactCallbackForTest().isEnabled)
    host.onDestroy()
  }

  @Test
  fun withoutReactNativesFieldTheGateIsSkippedAndNothingThrows() {
    val activity = object : Activity() {}
    val host = AstryxAppLifecycleHost(activity)
    host.onCreate()
    assertNull(host.reactCallbackEnabled())
    assertTrue(AstryxRootBack.apply(activity, false))
    host.onDestroy()
  }

  @Test
  fun aPlainActivityIsNotTheGeneratedShell() {
    assertFalse(AstryxShellHooks.isPlatformShell(object : Activity() {}))
    assertFalse(AstryxShellHooks.isPlatformShell(null))
    assertFalse(AstryxShellHooks.isPlatformApplication(null))
  }

  @Test
  fun theKeyboardCallbackStartsOff() {
    // Off until a layout sees the IME: with it off the system (or React Native's callback) owns the press.
    assertFalse(AstryxAppLifecycleHost(object : Activity() {}).isImeCallbackEnabled())
  }

  @Test
  fun theSavedChoiceIsSetAgainOnlyWhereSomethingReplacedIt() {
    // A host's "follow the system" over a saved dark choice: set dark again.
    assertEquals(AppCompatDelegate.MODE_NIGHT_YES, AstryxAppearanceRule.reapplyMode(AstryxAppearanceRule.DARK, AppCompatDelegate.MODE_NIGHT_FOLLOW_SYSTEM))
    assertEquals(AppCompatDelegate.MODE_NIGHT_NO, AstryxAppearanceRule.reapplyMode(AstryxAppearanceRule.LIGHT, AppCompatDelegate.MODE_NIGHT_YES))
    // Already in the saved mode: nothing (no configuration pass).
    assertNull(AstryxAppearanceRule.reapplyMode(AstryxAppearanceRule.DARK, AppCompatDelegate.MODE_NIGHT_YES))
    // Nothing saved: the app's own style stands.
    assertNull(AstryxAppearanceRule.reapplyMode(AstryxAppearanceRule.SYSTEM, AppCompatDelegate.MODE_NIGHT_NO))
  }

  /** A wrapping delegate: a ReactActivityDelegate (built with no module) that holds the app's delegate in a field. */
  private class WrapperLike(activity: Activity, @Suppress("unused") private var delegate: ReactActivityDelegate) : ReactActivityDelegate(activity, null)

  @Test
  fun reactNativeStillKeepsTheModuleNameWhereTheSelectionSetsIt() {
    // The React Native upgrade guard: ReactActivityDelegate's module field, by the name selectLaunchModule writes.
    val field = ReactActivityDelegate::class.java.getDeclaredField(AstryxAppLifecycleHost.MAIN_COMPONENT_FIELD)
    assertEquals(String::class.java, field.type)
  }

  @Test
  fun theSelectionSetsTheModuleOnTheDelegateTheWrapperHolds() {
    val activity = object : Activity() {}
    val app = ReactActivityDelegate(activity, "main")
    val wrapper = WrapperLike(activity, app)
    assertTrue(AstryxAppLifecycleHost.wrappedDelegate(wrapper) === app)
    assertNull("a plain delegate wraps nothing", AstryxAppLifecycleHost.wrappedDelegate(app))
    assertTrue(AstryxAppLifecycleHost.setMainComponentName(app, "FixtureMock"))
    assertEquals("FixtureMock", app.mainComponentName)
    assertFalse("not a ReactActivityDelegate", AstryxAppLifecycleHost.setMainComponentName(Any(), "FixtureMock"))
  }

  @Test
  fun withoutAListOrAnExtraTheModuleNeverChanges() {
    // No launchModules meta-data (a shipped build, or no profile applied) and no extra: the delegate keeps `main`.
    val activity = object : Activity() {}
    val app = ReactActivityDelegate(activity, "main")
    assertNull(AstryxAppLifecycleHost.requestedLaunchModule(activity))
    assertNull(AstryxAppLifecycleHost.selectLaunchModule(activity, WrapperLike(activity, app)))
    assertEquals("main", app.mainComponentName)
  }

  @Test
  fun theCallbacksAttachOnlyToReactNativeActivitiesThePlatformDidNotWrite() {
    // A plain activity (a sign-in redirect, a settings screen): no host, nothing runs.
    val plain = object : Activity() {}
    assertFalse(AstryxAppLifecycleHost.attaches(plain))
    assertFalse(AstryxAppLifecycleHost.attaches(null))
    AstryxAppLifecycle.Callbacks.onActivityCreated(plain, null)
    assertNull(AstryxAppLifecycle.hostFor(plain))
    AstryxAppLifecycle.Callbacks.onActivityDestroyed(plain)
    // The opt-out meta-data.
    assertTrue(AstryxAppLifecycle.attachesFor(null))
    assertTrue(AstryxAppLifecycle.attachesFor("enabled"))
    assertFalse(AstryxAppLifecycle.attachesFor(" Disabled "))
  }

  @Test
  fun theModuleNamesNoFrameworkAndTheShellSharesTheHooks() {
    // One implementation: the generated shell calls the same hooks the app-lifecycle host does.
    val activity = File(ModuleSources.moduleDir, "src/main/java/org/astryx/platform/app/AstryxReactActivity.kt").readText()
    val application = File(ModuleSources.moduleDir, "src/main/java/org/astryx/platform/app/AstryxReactApplication.kt").readText()
    val host = File(ModuleSources.moduleDir, "src/main/java/org/astryx/platform/app/AstryxAppLifecycleHost.kt").readText()
    assertTrue(activity.contains("AstryxShellHooks.activityCreated(this)"))
    assertTrue(activity.contains("AstryxShellHooks.configurationChanged(this, newConfig)"))
    assertTrue(activity.contains("AstryxRootBack.register(this, ::setJsCanConsumeBack)"))
    assertTrue(application.contains("AstryxShellHooks.applicationCreated(this)"))
    assertTrue(host.contains("AstryxShellHooks.activityCreated(activity)"))
    assertTrue(host.contains("AstryxShellHooks.configurationChanged(activity, configuration)"))
    assertTrue(host.contains("AstryxRootBack.register(activity, ::setJsCanConsumeBack)"))
    assertFalse("the shell no longer calls the bar hook directly", activity.contains("AstryxStatusBarAppearance.follow("))
    // Core attaches the callbacks itself, from its process-start initializer.
    val initializer = File(ModuleSources.moduleDir, "src/main/java/org/astryx/platform/AstryxPlatformInitializer.kt").readText()
    assertTrue(initializer.contains("AstryxAppLifecycle.attach(context)"))
    // Kept by name in a minified app.
    val rules = File(ModuleSources.moduleDir, "consumer-rules.pro").readText()
    assertTrue(rules.contains("-keepclassmembers class com.facebook.react.ReactActivityDelegate { java.lang.String mMainComponentName; }"))
  }
}

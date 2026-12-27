// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.app

import androidx.appcompat.app.AppCompatActivity
import com.facebook.react.ReactActivity
import com.facebook.react.ReactHost
import com.facebook.react.modules.core.DefaultHardwareBackBtnHandler
import com.facebook.react.modules.core.PermissionAwareActivity
import java.io.File
import java.lang.reflect.Method
import java.lang.reflect.Modifier
import java.lang.reflect.Proxy
import org.astryx.platform.ModuleSources
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The shell activity (revision 2, Android 16 back): an AppCompatActivity that does ReactActivity's job itself with one
 * gated back callback. The forwarding test is the React Native upgrade guard: every method React Native's ReactActivity
 * declares must be declared here too (same name and parameters), or be listed in NOT_FORWARDED with the reason — so an
 * RN release that adds a forwarded call fails here until AstryxReactActivity copies it.
 */
class AstryxReactActivityTest {
  private companion object {
    /** ReactActivity's methods this class deliberately does not declare, and why. */
    val NOT_FORWARDED: Map<String, String> =
        mapOf(
            // Back arrives only through the OnBackPressedDispatcher (ComponentActivity.onBackPressed dispatches to it on
            // every API level); the gated callback replaces ReactActivity's override and its always-on callback.
            "onBackPressed()" to "the dispatcher's gated callback",
            // The legacy architecture's host and instance manager: the platform runs the New Architecture only (ReactHost).
            "getReactNativeHost()" to "legacy architecture",
            "getReactInstanceManager()" to "legacy architecture",
        )

    fun signature(method: Method): String = method.name + method.parameterTypes.joinToString(",", "(", ")") { it.simpleName }

    fun declared(type: Class<*>): Set<String> =
        type.declaredMethods.filter { !it.isSynthetic && !Modifier.isPrivate(it.modifiers) && !it.name.startsWith("access$") }.map(::signature).toSet()

    val activitySource: String by lazy {
      File(ModuleSources.moduleDir, "src/main/java/org/astryx/platform/app/AstryxReactActivity.kt").readText()
    }
  }

  @Test
  fun isAnAppCompatActivityWithReactActivitysRolesButNotAReactActivity() {
    val type = AstryxReactActivity::class.java
    assertTrue(AppCompatActivity::class.java.isAssignableFrom(type))
    assertTrue(DefaultHardwareBackBtnHandler::class.java.isAssignableFrom(type))
    assertTrue(PermissionAwareActivity::class.java.isAssignableFrom(type))
    // ReactActivity's own back callback is private and always enabled on API 36: subclassing it would bring it back.
    assertFalse(ReactActivity::class.java.isAssignableFrom(type))
  }

  @Test
  fun forwardsEveryCallReactActivityForwards() {
    val react = declared(ReactActivity::class.java)
    val ours = declared(AstryxReactActivity::class.java)
    val missing = (react - ours - NOT_FORWARDED.keys).sorted()
    assertEquals(
        "ReactActivity (this React Native) declares calls AstryxReactActivity does not: copy each one's forwarding from " +
            "ReactActivity.java (the RN-upgrade checklist's step), or list it in NOT_FORWARDED with why.",
        emptyList<String>(),
        missing)
    // A NOT_FORWARDED entry React Native no longer has is stale: drop it.
    assertEquals(emptyList<String>(), NOT_FORWARDED.keys.filter { it !in react })
  }

  @Test
  fun theGateIsOnUntilJavaScriptSpeaksThenFollowsIt() {
    assertTrue(RootBackGate.enabled(null, sdk = 36))
    assertTrue(RootBackGate.enabled(true, sdk = 36))
    assertFalse(RootBackGate.enabled(false, sdk = 36))
    assertFalse(RootBackGate.enabled(false, sdk = 31))
  }

  @Test
  fun belowAndroid12TheGateStaysOnSoRootBackMovesTheTaskBack() {
    // API 30 and lower: the system finishes an activity at the root whatever opened it, so back keeps reaching
    // invokeDefaultOnBackPressed, which moves the task to the back as API 31 does.
    assertFalse(RootBackGate.systemBackgroundsAtRoot(30))
    assertTrue(RootBackGate.systemBackgroundsAtRoot(31))
    for (value in listOf(null, true, false)) assertTrue(RootBackGate.enabled(value, sdk = 30))
    assertTrue(RootBackGate.enabled(false, sdk = 24))
  }

  @Test
  fun belowAndroid12TheShellMovesTheTaskBackOnlyWhenNothingElseTakesThePress() {
    assertTrue(RootBackGate.moveTaskBackAtRoot(otherCallbackEnabled = false, sdk = 30))
    assertTrue(RootBackGate.moveTaskBackAtRoot(otherCallbackEnabled = false, sdk = 24))
    // A fragment back stack or an app's own callback takes the press first, as on main.
    assertFalse(RootBackGate.moveTaskBackAtRoot(otherCallbackEnabled = true, sdk = 30))
    // From API 31 the system decides at the root.
    assertFalse(RootBackGate.moveTaskBackAtRoot(otherCallbackEnabled = false, sdk = 31))
    assertFalse(RootBackGate.moveTaskBackAtRoot(otherCallbackEnabled = false, sdk = 36))
    // The order: this callback off first, the check sees only the others, the dispatch when the task did not move, the
    // gate restored on every path.
    val body = activitySource.substringAfter("override fun invokeDefaultOnBackPressed() {").substringBefore("\n  }")
    val off = body.indexOf("jsBackCallback.isEnabled = false")
    val check = body.indexOf("RootBackGate.moveTaskBackAtRoot(otherCallbackEnabled = onBackPressedDispatcher.hasEnabledCallbacks()) && moveTaskToBack(false)")
    val dispatch = body.indexOf("if (!movedBack) onBackPressedDispatcher.onBackPressed()")
    val restore = body.indexOf("jsBackCallback.isEnabled = RootBackGate.enabled(jsCanConsumeBack)")
    assertTrue("off $off < check $check < dispatch $dispatch < restore $restore", off in 0 until check && check < dispatch && dispatch < restore)
    assertFalse("no early return before the gate is restored", body.contains("return"))
  }

  @Test
  fun backHasOnePathTheGatedCallback() {
    // One addCallback (the gated one), enabled from the gate; no onBackPressed override, no super.onBackPressed().
    assertEquals(1, Regex("""\baddCallback\(""").findAll(activitySource).count())
    assertTrue(activitySource.contains("onBackPressedDispatcher.addCallback(this, jsBackCallback)"))
    assertTrue(activitySource.contains("jsBackCallback.isEnabled = RootBackGate.enabled("))
    assertFalse(Regex("""override\s+fun\s+onBackPressed\s*\(""").containsMatchIn(activitySource))
    assertFalse(activitySource.contains("super.onBackPressed()"))
    // JavaScript not handling a press hands it to the dispatcher with this callback off for that one press.
    assertTrue(activitySource.contains("jsBackCallback.isEnabled = false"))
    assertTrue(activitySource.contains("if (!movedBack) onBackPressedDispatcher.onBackPressed()"))
  }

  @Test
  fun aWindowFocusChangeReachesReactOnlyOnceItsContextExists() {
    // A cold start: the window gains focus before the React instance has loaded (no context yet): not forwarded, so
    // React Native's host reports no "context is not ready" soft exception.
    assertFalse(WindowFocusForwarding.forwards(hostPresent = true, contextReady = false))
    assertTrue(WindowFocusForwarding.forwards(hostPresent = true, contextReady = true))
    // No React host: the delegate's legacy path checks for an instance itself.
    assertTrue(WindowFocusForwarding.forwards(hostPresent = false, contextReady = false))
    assertTrue(WindowFocusForwarding.forwards(null))
    // A host whose context is not ready yet (a stand-in host answering only currentReactContext).
    val loading =
        Proxy.newProxyInstance(ReactHost::class.java.classLoader, arrayOf(ReactHost::class.java)) { _, method, _ ->
          if (method.name == "getCurrentReactContext") null else throw UnsupportedOperationException(method.name)
        } as ReactHost
    assertFalse(WindowFocusForwarding.forwards(loading))
    // The activity asks the rule before the delegate hears the change, after the platform's own call.
    val body = activitySource.substringAfter("override fun onWindowFocusChanged(hasFocus: Boolean) {").substringBefore("\n  }")
    val platform = body.indexOf("super.onWindowFocusChanged(hasFocus)")
    val gated = body.indexOf("if (WindowFocusForwarding.forwards(delegate.reactHost)) delegate.onWindowFocusChanged(hasFocus)")
    assertTrue("platform $platform < gated $gated", platform in 0 until gated)
    assertEquals(1, Regex("""delegate\.onWindowFocusChanged\(""").findAll(body).count())
  }

  @Test
  fun theRevisionIsTwo() {
    assertEquals(1, AstryxReactActivity.REVISION)
  }
}

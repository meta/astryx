// Copyright (c) Meta Platforms, Inc. and affiliates.

package androidx.fragment.app

import androidx.activity.BackEventCompat
import java.lang.reflect.Modifier
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The predictive-back bridge against the androidx.fragment this module resolves: every non-public member the bridge
 * calls exists with the shape the bridge was compiled against (a newer fragment that renames or removes one fails here
 * first, and at run time the bridge turns the LinkageError into the plain-pop fallback), and the fallback flag behaves.
 */
class AstryxFragmentBackBridgeTest {
  @After
  fun reset() {
    AstryxFragmentBackBridge.resetForTesting()
  }

  @Test
  fun theMembersTheBridgeCallsExistInTheResolvedFragment() {
    val manager = FragmentManager::class.java
    assertEquals(BackStackRecord::class.java, manager.getDeclaredField("mTransitioningOp").type)
    assertEquals(java.util.ArrayList::class.java, manager.getDeclaredField("mBackStackChangeListeners").type)
    for (name in listOf("prepareBackStackTransition", "cancelBackStackTransition", "handleOnBackPressed")) {
      val method = manager.getDeclaredMethod(name)
      assertFalse("$name must not be private", Modifier.isPrivate(method.modifiers))
      assertEquals(Void.TYPE, method.returnType)
    }
    val collect = manager.getDeclaredMethod("collectChangedControllers", java.util.ArrayList::class.java, Integer.TYPE, Integer.TYPE)
    assertFalse(Modifier.isPrivate(collect.modifiers))
    assertEquals(java.util.Set::class.java, collect.returnType)
    // A Kotlin-internal class in androidx.fragment (Java, like the bridge, can name it; a Kotlin test looks it up).
    val controllers = Class.forName("androidx.fragment.app.SpecialEffectsController")
    val progress = controllers.getDeclaredMethod("processProgress", BackEventCompat::class.java)
    assertFalse(Modifier.isPrivate(progress.modifiers))
    FragmentManager.OnBackStackChangedListener::class.java.getMethod("onBackStackChangeProgressed", BackEventCompat::class.java)
  }

  @Test
  fun aLinkageErrorDisablesTheBridgeForTheProcessAndEveryCallAnswersFalse() {
    assertTrue(AstryxFragmentBackBridge.isUsable())
    assertNull(AstryxFragmentBackBridge.failure())
    val error = NoSuchFieldError("mTransitioningOp")
    AstryxFragmentBackBridge.disableForTesting(error)
    assertFalse(AstryxFragmentBackBridge.isUsable())
    assertSame(error, AstryxFragmentBackBridge.failure())
    // Disabled: no call reaches the FragmentManager (a null-free stand-in would throw if one did).
    val unreachable = FragmentManagerImpl()
    assertFalse(AstryxFragmentBackBridge.started(unreachable))
    assertFalse(AstryxFragmentBackBridge.progressed(unreachable, BackEventCompat(0f, 0f, 0.5f, BackEventCompat.EDGE_LEFT)))
    assertFalse(AstryxFragmentBackBridge.completed(unreachable))
    assertFalse(AstryxFragmentBackBridge.cancelled(unreachable))
    // The first failure is the one kept for the log line.
    AstryxFragmentBackBridge.disableForTesting(IllegalAccessError("later"))
    assertSame(error, AstryxFragmentBackBridge.failure())
  }

  @Test
  fun aWorkingBridgeAnswersTrueWhenNothingIsTransitioning() {
    val manager = FragmentManagerImpl()
    assertNotNull(manager)
    // No transition prepared: progress is a no-op that still links every member it touches.
    assertTrue(AstryxFragmentBackBridge.progressed(manager, BackEventCompat(0f, 0f, 0.5f, BackEventCompat.EDGE_LEFT)))
    assertTrue(AstryxFragmentBackBridge.isUsable())
  }
}

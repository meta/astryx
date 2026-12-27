// Copyright (c) Meta Platforms, Inc. and affiliates.

package com.google.android.material.appbar

import java.lang.reflect.Modifier
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** The app bar offset bridge against the Material this module resolves, and its unusable state. */
class AstryxAppBarOffsetBridgeTest {
  @After
  fun reset() {
    AstryxAppBarOffsetBridge.setUsableForTesting(true)
  }

  @Test
  fun theMemberTheBridgeCallsExistsInTheResolvedMaterial() {
    val method = AppBarLayout::class.java.getDeclaredMethod("onOffsetChanged", Integer.TYPE)
    assertFalse(Modifier.isPrivate(method.modifiers))
    assertEquals(Void.TYPE, method.returnType)
  }

  @Test
  fun theBridgeStartsUsableAndTheSeamTurnsItOff() {
    // A real AppBarLayout needs an Android Context, so the guarded call itself is covered by the emulator round.
    assertTrue(AstryxAppBarOffsetBridge.isUsable())
    assertFalse("nothing to log while it works", AstryxAppBarOffsetBridge.claimFailureLog())
    AstryxAppBarOffsetBridge.setUsableForTesting(false)
    assertFalse(AstryxAppBarOffsetBridge.isUsable())
    // Logged once per process, never per scroll.
    assertTrue(AstryxAppBarOffsetBridge.claimFailureLog())
    assertFalse(AstryxAppBarOffsetBridge.claimFailureLog())
  }
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.navigation

import android.content.Context
import org.astryx.platform.navigation.stack.AstryxHeaderSlotView
import org.astryx.platform.navigation.stack.AstryxStackHostView
import org.astryx.platform.navigation.stack.AstryxStackScreenView
import org.astryx.platform.navigation.tabs.AstryxTabAccessoryView
import org.astryx.platform.navigation.tabs.AstryxTabScreenView
import org.astryx.platform.navigation.tabs.AstryxTabsHostView
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The Android navigation views adopt the seam (platform/seam) on classes another engine can create: each is made from a
 * plain Context, and the two hosts take what they need of their engine as an AstryxNavigationEngine (React Native's is
 * ReactNavigationEngine), never React Native's context or UI manager. Reflection only: no view is made here.
 */
class NavigationEngineNeutralTest {
  private val reactOnly = listOf("com.facebook.react.uimanager.ThemedReactContext", "com.facebook.react.bridge.ReactContext", "com.facebook.react.bridge.UIManagerListener")

  private fun constructorParameters(type: Class<*>): List<Class<*>> = type.declaredConstructors.single().parameterTypes.toList()

  @Test
  fun theHostsAreMadeFromAContextAndAnEngine() {
    for (host in listOf(AstryxStackHostView::class.java, AstryxTabsHostView::class.java)) {
      assertEquals(host.simpleName, listOf(Context::class.java, AstryxNavigationEngine::class.java), constructorParameters(host))
    }
  }

  @Test
  fun theScreensSlotsAndAccessoryAreMadeFromAContext() {
    for (view in listOf(AstryxStackScreenView::class.java, AstryxHeaderSlotView::class.java, AstryxTabScreenView::class.java, AstryxTabAccessoryView::class.java)) {
      assertEquals(view.simpleName, listOf(Context::class.java), constructorParameters(view))
    }
  }

  @Test
  fun theHostsHoldNoReactNativeContextOrUiManager() {
    for (host in listOf(AstryxStackHostView::class.java, AstryxTabsHostView::class.java)) {
      for (field in host.declaredFields) {
        assertTrue("${host.simpleName}.${field.name}: ${field.type.name}", field.type.name !in reactOnly)
      }
    }
  }
}

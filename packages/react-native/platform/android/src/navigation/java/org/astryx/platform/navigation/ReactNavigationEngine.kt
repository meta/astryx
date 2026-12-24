// Copyright (c) Meta Platforms, Inc. and affiliates.

// React Native's side of AstryxNavigationEngine: the activity, runtime and storage namespace of the view's
// ThemedReactContext, and Fabric's mount batches through its UI manager's listener.
package org.astryx.platform.navigation

import android.app.Activity
import com.facebook.react.bridge.UIManager
import com.facebook.react.bridge.UIManagerListener
import com.facebook.react.common.annotations.UnstableReactNativeAPI
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.common.UIManagerType
import org.astryx.platform.storage.StorageNamespace

@OptIn(UnstableReactNativeAPI::class)
internal class ReactNavigationEngine(private val reactContext: ThemedReactContext) : AstryxNavigationEngine {
  override val currentActivity: Activity?
    get() = reactContext.currentActivity

  override val runtime: Any?
    get() = reactContext.reactApplicationContext

  override fun storageNamespace(): String = StorageNamespace.of(reactContext.reactApplicationContext)

  override fun observeViewBatches(onBatchEnd: () -> Unit): AutoCloseable? {
    val uiManager = UIManagerHelper.getUIManager(reactContext, UIManagerType.FABRIC) ?: return null
    val listener =
        object : UIManagerListener {
          override fun willDispatchViewUpdates(uiManager: UIManager) = Unit

          override fun willMountItems(uiManager: UIManager) = Unit

          override fun didMountItems(uiManager: UIManager) = onBatchEnd()

          override fun didDispatchMountItems(uiManager: UIManager) = Unit

          override fun didScheduleMountItems(uiManager: UIManager) = Unit
        }
    uiManager.addUIManagerEventListener(listener)
    return AutoCloseable { UIManagerHelper.getUIManager(reactContext, UIManagerType.FABRIC)?.removeUIManagerEventListener(listener) }
  }
}

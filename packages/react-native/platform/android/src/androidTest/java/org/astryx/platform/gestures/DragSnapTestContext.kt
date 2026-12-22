// Copyright (c) Meta Platforms, Inc. and affiliates.

// The drag-and-snap view's instrumented tests: a React Native context with no instance behind it (the view's events go
// to the test's sink), as the web tests' host.
package org.astryx.platform.gestures

import android.content.Context
import com.facebook.react.bridge.Callback
import com.facebook.react.bridge.CatalystInstance
import com.facebook.react.bridge.JavaScriptContextHolder
import com.facebook.react.bridge.JavaScriptModule
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.RuntimeExecutor
import com.facebook.react.bridge.UIManager
import com.facebook.react.turbomodule.core.interfaces.CallInvokerHolder

internal class BridgelessTestContext(base: Context) : ReactApplicationContext(base) {
  override fun <T : JavaScriptModule> getJSModule(jsInterface: Class<T>): T = throw UnsupportedOperationException("no instance")
  override fun <T : NativeModule> hasNativeModule(nativeModuleInterface: Class<T>): Boolean = false
  override fun getNativeModules(): Collection<NativeModule> = emptyList()
  override fun <T : NativeModule> getNativeModule(nativeModuleInterface: Class<T>): T? = null
  override fun getNativeModule(moduleName: String): NativeModule? = null
  override fun getCatalystInstance(): CatalystInstance = throw UnsupportedOperationException("no instance")
  @Deprecated("the legacy question") override fun hasActiveCatalystInstance(): Boolean = false
  override fun hasActiveReactInstance(): Boolean = false
  @Deprecated("the legacy question") override fun hasCatalystInstance(): Boolean = false
  override fun hasReactInstance(): Boolean = false
  override fun getRuntimeExecutor(): RuntimeExecutor? = null
  override fun destroy() {}
  override fun handleException(e: Exception) {
    throw e
  }
  @Deprecated("the legacy question") override fun isBridgeless(): Boolean = true
  override fun getJavaScriptContextHolder(): JavaScriptContextHolder? = null
  override fun getJSCallInvokerHolder(): CallInvokerHolder? = null
  @Deprecated("the legacy question") override fun getFabricUIManager(): UIManager? = null
  override fun getSourceURL(): String? = null
  override fun registerSegment(segmentId: Int, path: String, callback: Callback) {}
}

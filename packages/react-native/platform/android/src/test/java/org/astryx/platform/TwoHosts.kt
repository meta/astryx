// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM fixture: two React Native hosts in one process, as an app has when it runs a namespaced runtime (its own
// runtime beside the app's). Each host is one ReactApplicationContext; a view's context is a ThemedReactContext over
// it, as Fabric builds them. The Android stubs answer defaults (build.gradle: unitTests.returnDefaultValues), so the
// contexts construct without a device; nothing here reaches a React instance.
package org.astryx.platform

import android.content.ContextWrapper
import com.facebook.react.bridge.Callback
import com.facebook.react.bridge.CatalystInstance
import com.facebook.react.bridge.JavaScriptContextHolder
import com.facebook.react.bridge.JavaScriptModule
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.RuntimeExecutor
import com.facebook.react.bridge.UIManager
import com.facebook.react.turbomodule.core.interfaces.CallInvokerHolder
import com.facebook.react.uimanager.ThemedReactContext

/** One host: the ReactApplicationContext of one React Native runtime (no instance behind it). */
internal class TwoHostsFixtureHost(val name: String) : ReactApplicationContext(ContextWrapper(null)) {
  override fun <T : JavaScriptModule> getJSModule(jsInterface: Class<T>): T = throw UnsupportedOperationException("no instance: $name")

  override fun <T : NativeModule> hasNativeModule(nativeModuleInterface: Class<T>): Boolean = false

  override fun getNativeModules(): Collection<NativeModule> = emptyList()

  override fun <T : NativeModule> getNativeModule(nativeModuleInterface: Class<T>): T? = null

  override fun getNativeModule(moduleName: String): NativeModule? = null

  override fun getCatalystInstance(): CatalystInstance = throw UnsupportedOperationException("no instance: $name")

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

  override fun toString(): String = "host($name)"
}

/** The app's host and a namespaced runtime's, each with a view context, as one process holds them. */
internal class TwoHosts {
  val app = TwoHostsFixtureHost("app")
  val project = TwoHostsFixtureHost("project")

  /** A view's context in `host` (what a view manager hands a view), as Fabric builds it: surface 1 of a module. */
  fun viewContext(host: ReactApplicationContext): ThemedReactContext = ThemedReactContext(host, ContextWrapper(null), "Main", 1)
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. React Native's AstryxModuleHost: what a module's engine-neutral work asks of its
// engine, answered from the module's ReactApplicationContext (one per React Native runtime). The namespace is read on
// every call, as the modules read StorageNamespace.of before their work moved: the project host registers its runtime
// before any module exists, and an app's runtime only becomes `app` once its ReactHost holds the context.
package org.astryx.platform

import android.app.Activity
import android.content.Context
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.modules.core.PermissionAwareActivity
import com.facebook.react.modules.core.PermissionListener
import org.astryx.platform.network.AstryxAppCaches
import org.astryx.platform.network.AstryxProjectNetworking
import org.astryx.platform.storage.StorageNamespace

internal class AstryxReactModuleHost(private val reactContext: ReactApplicationContext) : AstryxModuleHost {
  override val context: Context
    get() = reactContext

  override val runtime: Any
    get() = AstryxRuntime.hostOf(reactContext)

  override val namespace: String
    get() = StorageNamespace.of(reactContext)

  override val bundleUrl: String?
    get() = reactContext.sourceURL

  override val compatChecks: List<Triple<String, Boolean, String>>
    get() = listOf(Triple("projectNetworkingScope", runCatching { AstryxProjectNetworking.canScope() }.getOrDefault(false), "React Native's private networking and WebSocket fields a Preview project's scoping sets"))

  override val currentActivity: Activity?
    get() = reactContext.currentActivity

  override fun surfaceActivity(rootTag: Double?): Activity? = SurfaceActivity.resolve(reactContext, rootTag)

  override fun checkCapability(capability: PreviewCapability, proceed: () -> Unit, deny: (PreviewDenial) -> Unit, request: ConsentRequest, ask: Boolean) {
    AstryxCapabilityGate.check(reactContext, capability, proceed, deny, request, ask)
  }

  override fun clearNetworkCaches(done: (httpCleared: Boolean, imagesCleared: Boolean) -> Unit) {
    AstryxAppCaches.clear(reactContext, done)
  }

  override fun permissionPrompter(): AstryxPermissionPrompter? {
    val activity = reactContext.currentActivity as? PermissionAwareActivity ?: return null
    return AstryxPermissionPrompter { permissions, requestCode, onResult ->
      activity.requestPermissions(permissions, requestCode, PermissionListener { code, names, results -> onResult.onResult(code, names, results) })
    }
  }
}

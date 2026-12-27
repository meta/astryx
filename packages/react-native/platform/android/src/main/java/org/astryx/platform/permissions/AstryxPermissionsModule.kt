// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxPermissions on Android: a runtime permission's state and its system prompt, so
// no view asks by being mounted (the API review's D13; the spec is src/specs/NativeAstryxPermissions.ts; iOS twin
// ios/permissions/AstryxPermissions.mm).
//
// `camera` (android.permission.CAMERA, which the app declares: the config plugin writes it when `camera` is opted in;
// this package declares no permission). Without it in the merged manifest `get` and `request` answer `not-declared`
// naming the entry (the system would refuse at once, and `blocked`'s Settings remedy has no toggle to offer):
// - granted → `granted`;
// - not granted, `shouldShowRequestPermissionRationale` true → `denied` (refused once; the app may ask again);
// - not granted, no rationale, and this app asked before (a flag this module keeps in its preferences, set whenever it
//   showed the prompt) → `blocked` ("don't ask again", or refused twice: only Settings changes it);
// - otherwise → `undetermined` (never asked).
// `hasHardware`: PackageManager.FEATURE_CAMERA_ANY. `request` shows the prompt for `undetermined` and `denied` (through
// the current activity's PermissionAwareActivity, which React Native's ReactActivity is) and resolves the state after;
// for `granted` or `blocked` it resolves the current state without a prompt. One prompt at a time (`busy`); no current
// activity → `no-activity`; an activity recreated while the prompt is up settles it with the state read on resume.
// Nothing runs at module creation.
package org.astryx.platform.permissions

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableMap
import org.astryx.platform.AstryxReactModuleHost
import org.astryx.platform.NativeAstryxPermissionsSpec
import org.astryx.platform.SeamGlue
import org.astryx.platform.seam.AstryxPermissionsSeamPermissionRequest
import org.astryx.platform.seam.AstryxPermissionsSeamPermissionResult
import org.astryx.platform.seam.AstryxPermissionsModule as PermissionsSeam

/** Public: the React Native module `AstryxPermissions`, created by name through the package; its contract is the JavaScript spec. */
public class AstryxPermissionsModule(reactContext: ReactApplicationContext) : NativeAstryxPermissionsSpec(reactContext), com.facebook.react.bridge.LifecycleEventListener {
  override fun getName(): String = NAME

  /** The module's work, behind its native seam (AstryxPermissionsWork): the camera and microphone permissions, over this module's runtime. */
  private val work = AstryxPermissionsWork(AstryxReactModuleHost(reactContext))

  // After `work` exists: React Native calls onHostResume at once when the host is already resumed (a module created
  // after launch), and Kotlin runs initializers in the order they are written.
  init {
    reactContext.addLifecycleEventListener(this)
  }

  override fun onHostResume(): Unit = work.onHostResume()

  override fun onHostPause(): Unit = Unit

  override fun onHostDestroy(): Unit = Unit

  override fun invalidate() {
    reactApplicationContext.removeLifecycleEventListener(this)
    super.invalidate()
  }

  /** The engine-neutral seam (the generated `AstryxPermissionsModule` interface). */
  internal val seam: PermissionsSeam = work

  // The module's behaviour revision (spec evolution rules, README; history in src/specs/NativeAstryxPermissions.ts).
  override fun getTypedExportedConstants(): Map<String, Any> = mapOf("version" to seam.constants().version.toInt())

  override fun get(request: ReadableMap, promise: Promise): Unit =
      seam.get(AstryxPermissionsSeamPermissionRequest(name = request.getString("name") ?: ""), SeamGlue.promise(promise) { encode(it) })

  override fun request(request: ReadableMap, promise: Promise): Unit =
      seam.request(AstryxPermissionsSeamPermissionRequest(name = request.getString("name") ?: ""), SeamGlue.promise(promise) { encode(it) })

  /** The record as the result map the module has always resolved. */
  private fun encode(r: AstryxPermissionsSeamPermissionResult): WritableMap =
      Arguments.createMap().apply {
        putString("status", r.status)
        putString("state", r.state)
        putBoolean("hasHardware", r.hasHardware)
        putString("reason", r.reason)
        putString("message", r.message)
      }

  internal companion object {
    const val NAME = "AstryxPermissions"
    const val MODULE_VERSION = AstryxPermissionsWork.MODULE_VERSION
  }
}

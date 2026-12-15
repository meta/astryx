// Copyright (c) Meta Platforms, Inc. and affiliates.

// AstryxBack (Android only): JavaScript tells the shell activity whether it can consume a back press at the root now —
// a BackRegistry consumer (sheet, menu, drawer, app handler), a direct BackHandler listener, or a navigator that can go
// back (a guard-held removal counts). AstryxReactActivity (or, for an app's own React Native activity, the app-lifecycle host: AstryxAppLifecycleHost) enables its one back callback only then, so with nothing to
// consume the system plays its back-to-home animation (Android 16 predictive back; native-stack design note §4.1.2).
// The library calls it on every change: on at once (before a consumer becomes visible), off after the commit that
// removed the last one.
//
// The last value is this module instance's (one per React Native runtime, never process-wide): it is applied to the
// current activity on every call and again when the host resumes (an activity re-created after a configuration
// change starts with its callback on), and withdrawn (null: the activity's callback on, as ReactActivity's) when the
// runtime goes away. A hosted project's runtime is served the module (the project host's module table: `ui`) but it changes
// nothing there: it acts for the app's own runtime only (StorageNamespace.isApp), so the activity's back stays the app's.
package org.astryx.platform

import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableMap
import org.astryx.platform.seam.AstryxBackSeamRootBackRequest
import org.astryx.platform.seam.AstryxBackModule as BackSeam

/** Public: the React Native module `AstryxBack`, created by name through the package; its contract is the JavaScript spec. */
public class AstryxBackModule(reactContext: ReactApplicationContext) : NativeAstryxBackSpec(reactContext), LifecycleEventListener {
  override fun getName(): String = NAME

  /** The module's work, behind its native seam (AstryxBackWork): the root back gate, over this module's runtime. */
  private val work = AstryxBackWork(AstryxReactModuleHost(reactContext))

  // After `work` exists: React Native calls onHostResume at once when the host is already resumed (a module created
  // after launch), and Kotlin runs initializers in the order they are written.
  init {
    reactContext.addLifecycleEventListener(this)
  }

  /** The engine-neutral seam (the generated `AstryxBackModule` interface). */
  internal val seam: BackSeam = work

  // The module's behaviour revision (spec evolution rules, README; history in src/specs/NativeAstryxBack.ts).
  override fun getTypedExportedConstants(): Map<String, Any> = mapOf("version" to seam.constants().version.toInt())

  // `enabled` absent or null reads as false.
  override fun setRootBackEnabled(request: ReadableMap): Unit =
      seam.setRootBackEnabled(AstryxBackSeamRootBackRequest(enabled = request.hasKey("enabled") && !request.isNull("enabled") && request.getBoolean("enabled")))

  override fun onHostResume(): Unit = work.onHostResume()

  override fun onHostPause(): Unit = Unit

  override fun onHostDestroy(): Unit = Unit

  override fun invalidate() {
    reactApplicationContext.removeLifecycleEventListener(this)
    work.invalidate()
    super.invalidate()
  }

  internal companion object {
    const val NAME = "AstryxBack"
  }
}

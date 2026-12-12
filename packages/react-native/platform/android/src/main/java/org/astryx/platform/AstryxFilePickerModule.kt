// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The system pickers as a promise: the Photo Picker (`photos`: ActivityResultContracts
// .PickVisualMedia / .PickMultipleVisualMedia; the AndroidX back-port opens the document picker where the Photo Picker
// is missing) and the Storage Access Framework (`files`: OpenDocument / OpenMultipleDocuments with the MIME types made
// from FileInput's `accept`). Both are launched through the current ComponentActivity's ActivityResultRegistry, one at a
// time, and resolve with {uri, name, size, type} read from the ContentResolver (OpenableColumns). No camera source:
// a system camera result needs a FileProvider and, if the app declares CAMERA, the permission; `getSources()` leaves it
// out. `onLoading` is never called: reading the metadata of a granted URI is quick.
//
// The launching activity can be recreated while a picker is open ("Don't keep activities", a font, locale or other
// configuration change). Its registry key is saved with its state, so when a new activity resumes this module
// registers the pick's contract under the same key on the new registry, which delivers the result it holds for that
// key; if it holds none the pick resolves `cancelled`. A new pick while a pick's activity is gone resolves that pick
// `cancelled` and starts, instead of answering `busy` for ever. A process death loses the promise with the JS runtime.
package org.astryx.platform

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Callback
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableArray
import org.astryx.platform.seam.AstryxFilePickerSeamPickOptions
import org.astryx.platform.seam.AstryxFilePickerModule as FilePickerSeam

/** Public: the React Native module `AstryxFilePicker`, created by name through the package; its contract is the JavaScript spec. */
public class AstryxFilePickerModule(reactContext: ReactApplicationContext) :
    NativeAstryxFilePickerSpec(reactContext), LifecycleEventListener {

  override fun getName(): String = NAME

  /** The module's work, behind its native seam (AstryxFilePickerWork): the system photo and document pickers. */
  private val work = AstryxFilePickerWork(AstryxReactModuleHost(reactContext))

  // After `work` exists: React Native calls onHostResume at once when the host is already resumed (a module created
  // after launch), and Kotlin runs initializers in the order they are written.
  init {
    reactContext.addLifecycleEventListener(this)
  }

  /** The engine-neutral seam (the generated `AstryxFilePickerModule` interface). */
  internal val seam: FilePickerSeam = work

  // The module's behaviour revision (spec evolution rules, README; history in src/specs/NativeAstryxFilePicker.ts).
  override fun getTypedExportedConstants(): Map<String, Any> = mapOf("version" to seam.constants().version.toInt())

  override fun getSources(): WritableArray = Arguments.createArray().apply { seam.getSources().forEach { pushString(it) } }

  // `media` absent or null is "all"; `limit` absent is 0 (the platform's maximum); absent type lists are empty.
  override fun pick(options: ReadableMap, onLoading: Callback, promise: Promise): Unit =
      seam.pick(
          AstryxFilePickerSeamPickOptions(
              source = options.getString("source") ?: "",
              multiple = options.hasKey("multiple") && options.getBoolean("multiple"),
              limit = if (options.hasKey("limit")) options.getInt("limit").toDouble() else 0.0,
              media = options.getString("media") ?: "all",
              mimeTypes = strings(options, "mimeTypes"),
              extensions = strings(options, "extensions"),
              rootTag = SurfaceActivity.rootTagField(options),
          ),
          { onLoading.invoke() },
          SeamGlue.promise(promise) { r ->
            Arguments.createMap().apply {
              putString("status", r.status)
              putArray(
                  "files",
                  Arguments.createArray().apply {
                    r.files.forEach { file ->
                      pushMap(
                          Arguments.createMap().apply {
                            putString("uri", file.uri)
                            putString("name", file.name)
                            putDouble("size", file.size)
                            putString("type", file.type)
                            file.width?.let { putDouble("width", it) }
                            file.height?.let { putDouble("height", it) }
                            file.duration?.let { putDouble("duration", it) }
                            file.creationDate?.let { putDouble("creationDate", it) }
                          })
                    }
                  })
              putString("reason", r.reason)
              putString("message", r.message)
            }
          })

  private fun strings(options: ReadableMap, key: String): List<String> {
    val array = if (options.hasKey(key) && !options.isNull(key)) options.getArray(key) else null
    return if (array == null) emptyList() else (0 until array.size()).mapNotNull { array.getString(it) }
  }

  override fun onHostResume(): Unit = work.onHostResume()

  override fun onHostPause(): Unit = Unit

  override fun onHostDestroy(): Unit = Unit

  override fun invalidate() {
    reactApplicationContext.removeLifecycleEventListener(this)
    work.invalidate()
    super.invalidate()
  }

  internal companion object {
    const val MODULE_VERSION = AstryxFilePickerWork.MODULE_VERSION
    const val NAME = "AstryxFilePicker"
  }
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Material 3's date and time pickers for the library's native date presentation (the JS
// side is src/datePicker/AndroidDatePicker.tsx): MaterialDatePicker (a single date and a date range, each with its own
// keyboard entry mode) and MaterialTimePicker (the dial, with keyboard entry), shown as dialog fragments over the
// current FragmentActivity (React Native's ReactActivity is an AppCompatActivity).
//
// Values cross as ISO wall-clock strings. MaterialDatePicker selects UTC-midnight milliseconds, so a date is converted
// with a UTC calendar both ways (never the device zone), and a date never shifts a day. Bounds become CalendarConstraints
// (start/end months and a validator pair); MaterialTimePicker has no bounds (the JS side checks them on commit).
// The dialogs take the package's Material 3 themes (res/values/astryx_date_picker.xml): an AppCompat app theme cannot
// inflate Material components on its own. One dialog at a time; a second request resolves `unavailable`.
//
// Activity recreation (a configuration change the app does not handle, "Don't keep activities"): the FragmentManager
// restores the dialog fragment over the new activity, but without its listeners and without the field it belonged to,
// so its Done did nothing (QA-A-2). The promise already settled `dismissed` when the old dialog went with its activity.
// On the next host resume the module dismisses any restored picker that is not the one it is showing, and settles an
// open request as `dismissed` if its activity is gone.
package org.astryx.platform.controls

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableMap
import org.astryx.platform.AstryxReactModuleHost
import org.astryx.platform.NativeAstryxDatePickerSpec
import org.astryx.platform.SeamGlue
import org.astryx.platform.SurfaceActivity
import org.astryx.platform.seam.AstryxDatePickerSeamDateRequest
import org.astryx.platform.seam.AstryxDatePickerSeamPickerResult
import org.astryx.platform.seam.AstryxDatePickerSeamRangeRequest
import org.astryx.platform.seam.AstryxDatePickerSeamTimeRequest
import org.astryx.platform.seam.AstryxDatePickerModule as DatePickerSeam

/** Public: the React Native module `AstryxDatePicker`, created by name through the package; its contract is the JavaScript spec. */
public class AstryxDatePickerModule(reactContext: ReactApplicationContext) : NativeAstryxDatePickerSpec(reactContext), LifecycleEventListener {
  /** The module's work, behind its native seam (AstryxDatePickerWork): Material date, range and time dialogs. */
  private val work = AstryxDatePickerWork(AstryxReactModuleHost(reactContext))

  // After `work` exists: React Native calls onHostResume at once when the host is already resumed (a module created
  // after launch), and Kotlin runs initializers in the order they are written.
  init {
    reactContext.addLifecycleEventListener(this)
  }

  override fun invalidate() {
    reactApplicationContext.removeLifecycleEventListener(this)
    work.invalidate()
    super.invalidate()
  }

  override fun onHostResume(): Unit = work.onHostResume()

  override fun onHostPause(): Unit = Unit

  override fun onHostDestroy(): Unit = Unit

  override fun getName(): String = NAME

  /** The engine-neutral seam (the generated `AstryxDatePickerModule` interface). */
  internal val seam: DatePickerSeam = work

  // The module's behaviour revision (spec evolution rules, README; history in src/specs/NativeAstryxDatePicker.ts).
  override fun getTypedExportedConstants(): Map<String, Any> = mapOf("version" to seam.constants().version.toInt())

  override fun isAvailable(): Boolean = seam.isAvailable()

  // Strings absent or null read as ''; `firstDayOfWeek` absent or null as -1 (the locale's).
  override fun openDate(request: ReadableMap, promise: Promise): Unit =
      seam.openDate(
          AstryxDatePickerSeamDateRequest(
              value = request.string("value"),
              min = request.string("min"),
              max = request.string("max"),
              title = request.string("title"),
              firstDayOfWeek = request.int("firstDayOfWeek").toDouble(),
              positiveLabel = request.string("positiveLabel"),
              negativeLabel = request.string("negativeLabel"),
              rootTag = SurfaceActivity.rootTagField(request),
          ),
          SeamGlue.promise(promise) { encode(it) })

  override fun openDateRange(request: ReadableMap, promise: Promise): Unit =
      seam.openDateRange(
          AstryxDatePickerSeamRangeRequest(
              start = request.string("start"),
              end = request.string("end"),
              min = request.string("min"),
              max = request.string("max"),
              title = request.string("title"),
              firstDayOfWeek = request.int("firstDayOfWeek").toDouble(),
              positiveLabel = request.string("positiveLabel"),
              negativeLabel = request.string("negativeLabel"),
              rootTag = SurfaceActivity.rootTagField(request),
          ),
          SeamGlue.promise(promise) { encode(it) })

  override fun openTime(request: ReadableMap, promise: Promise): Unit =
      seam.openTime(
          AstryxDatePickerSeamTimeRequest(
              value = request.string("value"),
              title = request.string("title"),
              hourCycle = request.string("hourCycle"),
              positiveLabel = request.string("positiveLabel"),
              negativeLabel = request.string("negativeLabel"),
              rootTag = SurfaceActivity.rootTagField(request),
          ),
          SeamGlue.promise(promise) { encode(it) })

  private fun encode(r: AstryxDatePickerSeamPickerResult): WritableMap =
      Arguments.createMap().apply {
        putString("action", r.action)
        putString("value", r.value)
        putString("end", r.end)
      }

  internal companion object {
    const val MODULE_VERSION = AstryxDatePickerWork.MODULE_VERSION
    const val NAME = "AstryxDatePicker"
  }
}

private fun ReadableMap.string(key: String): String = if (hasKey(key) && !isNull(key)) getString(key) ?: "" else ""

private fun ReadableMap.int(key: String): Int = if (hasKey(key) && !isNull(key)) getDouble(key).toInt() else -1

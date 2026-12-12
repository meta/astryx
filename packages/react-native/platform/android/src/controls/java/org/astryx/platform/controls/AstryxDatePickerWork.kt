// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxDatePicker's work behind its native seam (the generated AstryxDatePickerModule
// interface), with no engine type: Material 3's date, date range and time pickers, shown as dialog fragments over the
// calling surface's FragmentActivity (its AstryxModuleHost's `surfaceActivity`). Values cross as ISO wall-clock
// strings; a date is converted with a UTC calendar both ways, so it never shifts a day. One dialog at a time; a second
// request resolves `unavailable`. The engine calls `onHostResume` when its runtime resumes (a restored picker without
// listeners is dismissed) and `invalidate` when it goes away (an open request settles `dismissed`).
package org.astryx.platform.controls

import android.text.format.DateFormat
import androidx.fragment.app.DialogFragment
import androidx.fragment.app.FragmentActivity
import com.google.android.material.datepicker.CalendarConstraints
import com.google.android.material.datepicker.CompositeDateValidator
import com.google.android.material.datepicker.DateValidatorPointBackward
import com.google.android.material.datepicker.DateValidatorPointForward
import com.google.android.material.datepicker.MaterialDatePicker
import com.google.android.material.timepicker.MaterialTimePicker
import com.google.android.material.timepicker.TimeFormat
import java.lang.ref.WeakReference
import java.util.Calendar
import java.util.Locale
import java.util.TimeZone
import org.astryx.platform.AstryxMainThread
import org.astryx.platform.AstryxModuleHost
import org.astryx.platform.R
import org.astryx.platform.seam.AstryxDatePickerSeamConstants
import org.astryx.platform.seam.AstryxDatePickerSeamDateRequest
import org.astryx.platform.seam.AstryxDatePickerSeamPickerResult
import org.astryx.platform.seam.AstryxDatePickerSeamRangeRequest
import org.astryx.platform.seam.AstryxDatePickerSeamTimeRequest
import org.astryx.platform.seam.AstryxSeamPromise
import org.astryx.platform.seam.AstryxDatePickerModule as DatePickerSeam

/** AstryxDatePicker's work as its native seam: any engine calls it with typed values, and reports its runtime's resume and end. */
internal class AstryxDatePickerWork(private val host: AstryxModuleHost) : DatePickerSeam {
  private var showing = false
  /** The dialog this module is showing, the activity it was shown over, and how to settle its request. */
  private var current: DialogFragment? = null
  private var shownOver: WeakReference<FragmentActivity>? = null
  private var settleOpen: ((AstryxDatePickerSeamPickerResult) -> Unit)? = null

  /** The runtime went away: an open request settles `dismissed`. */
  fun invalidate() {
    settleOpen?.invoke(result("dismissed"))
  }

  /**
   * The engine's runtime resumed: a picker the FragmentManager restored over a recreated activity (without its listeners)
   * is dismissed, and an open request whose activity is gone settles `dismissed`.
   */
  fun onHostResume() {
    val activity = host.currentActivity as? FragmentActivity ?: return
    val restored = activity.supportFragmentManager.findFragmentByTag(TAG) as? DialogFragment
    if (restored != null && restored !== current) restored.dismissAllowingStateLoss()
    if (shownOver != null && shownOver?.get() !== activity) settleOpen?.invoke(result("dismissed"))
  }

  override fun constants(): AstryxDatePickerSeamConstants = AstryxDatePickerSeamConstants(version = MODULE_VERSION.toDouble())

  override fun isAvailable(): Boolean = true

  override fun openDate(request: AstryxDatePickerSeamDateRequest, promise: AstryxSeamPromise<AstryxDatePickerSeamPickerResult>): Unit = onUiThread {
    val activity = hostActivity(request.rootTag, promise) ?: return@onUiThread
    val builder =
        MaterialDatePicker.Builder.datePicker()
            .setTheme(R.style.AstryxPlatform_DatePicker)
            .setTitleText(request.title)
            .labels(request.positiveLabel, request.negativeLabel)
            .setCalendarConstraints(constraints(request.firstDayOfWeek, request.min, request.max, request.value))
    utcMillis(request.value)?.let { builder.setSelection(it) }
    val picker = builder.build()
    present(promise) { settle ->
      picker.addOnPositiveButtonClickListener { selection -> settle(result("set", isoDate(selection))) }
      picker.addOnDismissListener { settle(result("dismissed")) }
      track(picker, activity)
      picker.show(activity.supportFragmentManager, TAG)
    }
  }

  override fun openDateRange(request: AstryxDatePickerSeamRangeRequest, promise: AstryxSeamPromise<AstryxDatePickerSeamPickerResult>): Unit = onUiThread {
    val activity = hostActivity(request.rootTag, promise) ?: return@onUiThread
    val builder =
        MaterialDatePicker.Builder.dateRangePicker()
            .setTheme(R.style.AstryxPlatform_DatePicker)
            .setTitleText(request.title)
            .labels(request.positiveLabel, request.negativeLabel)
            .setCalendarConstraints(constraints(request.firstDayOfWeek, request.min, request.max, request.start))
    val start = utcMillis(request.start)
    val end = utcMillis(request.end)
    if (start != null && end != null) builder.setSelection(androidx.core.util.Pair(start, end))
    val picker = builder.build()
    present(promise) { settle ->
      picker.addOnPositiveButtonClickListener { selection ->
        val first = selection.first
        val second = selection.second
        if (first != null && second != null) settle(result("set", isoDate(first), isoDate(second))) else settle(result("dismissed"))
      }
      picker.addOnDismissListener { settle(result("dismissed")) }
      track(picker, activity)
      picker.show(activity.supportFragmentManager, TAG)
    }
  }

  override fun openTime(request: AstryxDatePickerSeamTimeRequest, promise: AstryxSeamPromise<AstryxDatePickerSeamPickerResult>): Unit = onUiThread {
    val activity = hostActivity(request.rootTag, promise) ?: return@onUiThread
    val hourCycle = request.hourCycle
    val is24 = if (hourCycle.isEmpty()) DateFormat.is24HourFormat(activity) else hourCycle == "h23"
    val (hour, minute) = parseTime(request.value) ?: Calendar.getInstance().let { it.get(Calendar.HOUR_OF_DAY) to it.get(Calendar.MINUTE) }
    val picker =
        MaterialTimePicker.Builder()
            .setTheme(R.style.AstryxPlatform_TimePicker)
            .setTimeFormat(if (is24) TimeFormat.CLOCK_24H else TimeFormat.CLOCK_12H)
            .setHour(hour)
            .setMinute(minute)
            .setTitleText(request.title)
            .labels(request.positiveLabel, request.negativeLabel)
            .build()
    present(promise) { settle ->
      picker.addOnPositiveButtonClickListener {
        settle(result("set", String.format(Locale.ROOT, "%02d:%02d", picker.hour, picker.minute)))
      }
      picker.addOnDismissListener { settle(result("dismissed")) }
      track(picker, activity)
      picker.show(activity.supportFragmentManager, TAG)
    }
  }

  /** Runs `body` on the UI thread (the activity is resolved there; version 2 resolves the request's surface). */
  private fun onUiThread(body: () -> Unit) {
    AstryxMainThread.post(body)
  }

  /**
   * The calling surface's FragmentActivity (the request's `rootTag`; else the current one), or resolves `unavailable`
   * (no window, or a dialog already showing) and returns null. UI thread.
   */
  private fun hostActivity(rootTag: Double?, promise: AstryxSeamPromise<AstryxDatePickerSeamPickerResult>): FragmentActivity? {
    val activity = host.surfaceActivity(rootTag) as? FragmentActivity
    if (activity == null || showing) {
      promise.resolve(result("unavailable"))
      return null
    }
    return activity
  }

  private fun track(picker: DialogFragment, activity: FragmentActivity) {
    current = picker
    shownOver = WeakReference(activity)
  }

  /** Shows on the UI thread and resolves once: the positive button's result, else `dismissed` when the dialog goes. */
  private fun present(promise: AstryxSeamPromise<AstryxDatePickerSeamPickerResult>, show: (settle: (AstryxDatePickerSeamPickerResult) -> Unit) -> Unit) {
    showing = true
    var settled = false
    lateinit var settle: (AstryxDatePickerSeamPickerResult) -> Unit
    settle = { value ->
      if (!settled) {
        settled = true
        showing = false
        if (settleOpen === settle) {
          settleOpen = null
          current = null
          shownOver = null
        }
        promise.resolve(value)
      }
    }
    settleOpen = settle
    AstryxMainThread.post {
      try {
        show(settle)
      } catch (error: Throwable) {
        settle(result("unavailable"))
      }
    }
  }

  private fun constraints(firstDayOfWeek: Double, minDate: String, maxDate: String, openAt: String): CalendarConstraints {
    val builder = CalendarConstraints.Builder()
    val firstDay = firstDayOfWeek.toInt()
    if (firstDay in 0..6) builder.setFirstDayOfWeek(firstDay + 1)
    val min = utcMillis(minDate)
    val max = utcMillis(maxDate)
    val validators = mutableListOf<CalendarConstraints.DateValidator>()
    if (min != null) {
      builder.setStart(min)
      validators.add(DateValidatorPointForward.from(min))
    }
    if (max != null) {
      builder.setEnd(max)
      validators.add(DateValidatorPointBackward.before(max))
    }
    if (validators.isNotEmpty()) builder.setValidator(CompositeDateValidator.allOf(validators))
    // CalendarConstraints throws when the month it opens at lies outside start..end (a value outside min/max, which a
    // controlled value can be): open at the nearest bound instead.
    val at = utcMillis(openAt)
    val opensAt = when {
      at == null -> min
      min != null && at < min -> min
      max != null && at > max -> max
      else -> at
    }
    opensAt?.let { builder.setOpenAt(it) }
    return builder.build()
  }

  private fun result(action: String, value: String = "", end: String = "") = AstryxDatePickerSeamPickerResult(action = action, value = value, end = end)

  internal companion object {
    const val MODULE_VERSION = 1
    private const val TAG = "AstryxDatePicker"
    private val UTC: TimeZone = TimeZone.getTimeZone("UTC")

    /** `YYYY-MM-DD` → the UTC midnight MaterialDatePicker selects, or null. */
    fun utcMillis(iso: String): Long? {
      val fields = iso.trim().split("-").mapNotNull { it.toIntOrNull() }
      if (fields.size != 3) return null
      return Calendar.getInstance(UTC).apply {
        clear()
        set(fields[0], fields[1] - 1, fields[2])
      }.timeInMillis
    }

    /** UTC-midnight milliseconds → `YYYY-MM-DD` (read in UTC, so the day never moves). */
    fun isoDate(millis: Long): String {
      val calendar = Calendar.getInstance(UTC).apply { timeInMillis = millis }
      return String.format(Locale.ROOT, "%04d-%02d-%02d", calendar.get(Calendar.YEAR), calendar.get(Calendar.MONTH) + 1, calendar.get(Calendar.DAY_OF_MONTH))
    }

    fun parseTime(iso: String): Pair<Int, Int>? {
      val fields = iso.trim().split(":").mapNotNull { it.toIntOrNull() }
      return if (fields.size >= 2 && fields[0] in 0..23 && fields[1] in 0..59) fields[0] to fields[1] else null
    }
  }
}

// The dialog's buttons: the request's words when given, else Material's own OK/Cancel (the labels are optional on the
// JavaScript side; an empty string must not draw an empty button).
private fun <S> MaterialDatePicker.Builder<S>.labels(positive: String, negative: String): MaterialDatePicker.Builder<S> = apply {
  positive.takeIf { it.isNotEmpty() }?.let { setPositiveButtonText(it) }
  negative.takeIf { it.isNotEmpty() }?.let { setNegativeButtonText(it) }
}

private fun MaterialTimePicker.Builder.labels(positive: String, negative: String): MaterialTimePicker.Builder = apply {
  positive.takeIf { it.isNotEmpty() }?.let { setPositiveButtonText(it) }
  negative.takeIf { it.isNotEmpty() }?.let { setNegativeButtonText(it) }
}

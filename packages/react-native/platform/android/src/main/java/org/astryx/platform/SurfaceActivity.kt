// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.ReadableType
import com.facebook.react.bridge.UiThreadUtil
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.common.UIManagerType

/**
 * The activity a module presents over (the proposal's §3.4, "surface root tag"): the one holding the calling React
 * surface — the request's `rootTag` (React Native's RootTagContext) resolved to its root view — so a surface in another
 * activity presents there instead of over whichever activity is current. Without a root tag, or one Fabric does not
 * know, the current activity (version 1). UI thread only (Fabric resolves views there).
 */
internal object SurfaceActivity {
  fun rootTag(request: ReadableMap?): Int? {
    if (request == null || !request.hasKey("rootTag") || request.getType("rootTag") != ReadableType.Number) return null
    return request.getDouble("rootTag").toInt().takeIf { it > 0 }
  }

  /** A request record's `rootTag` as `rootTag(request)` reads it: absent, or not above 0, is none. */
  fun rootTag(rootTag: Double?): Int? = rootTag?.toInt()?.takeIf { it > 0 }

  fun resolve(context: ReactApplicationContext, request: ReadableMap?): Activity? = resolveTag(context, rootTag(request))

  /** The seam's form of `resolve`: the request record's `rootTag`. */
  fun resolve(context: ReactApplicationContext, rootTag: Double?): Activity? = resolveTag(context, rootTag(rootTag))

  /** The request's `rootTag` as a number, or null (the record field `resolve(context, rootTag)` takes). */
  fun rootTagField(request: ReadableMap?): Double? =
      if (request == null || !request.hasKey("rootTag") || request.getType("rootTag") != ReadableType.Number) null else request.getDouble("rootTag")

  private fun resolveTag(context: ReactApplicationContext, tag: Int?): Activity? {
    UiThreadUtil.assertOnUiThread()
    if (tag != null) {
      val view =
          try {
            UIManagerHelper.getUIManager(context, UIManagerType.FABRIC)?.resolveView(tag)
          } catch (error: Exception) {
            null
          }
      activityOf(view?.context)?.let { return it }
    }
    return context.currentActivity
  }

  private fun activityOf(start: Context?): Activity? {
    var context = start
    while (context is ContextWrapper) {
      if (context is Activity) return context
      context = context.baseContext
    }
    return null
  }
}

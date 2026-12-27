// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Icons for the navigation hosts' native bars: the stack's app
// bar items and the tabs host's items share this one loader. An icon is the router's `{sf?, glyph?, image?, scene?}`:
// Android draws `image` (an app's image URI, or an app-registered icon's mask resolved in JavaScript by
// chrome/symbols.ts) through core's icon cache, with core's project boundary (AstryxIconSource: a namespaced runtime's
// runtime draws local masks only — no remote mask, no file outside the project's); else `scene` — a built-in icon's glyph
// as a `VectorScene` (wire version 1, JSON), which the router sends for a glyph the theme draws as paths (vector icons:
// no PNG masks) — drawn at the bar's size through core's vector drawer (AstryxVectorBitmap: the same reader and drawing
// as `NativeVectorView`); else `glyph` as an app drawable of that name; `sf` is iOS's. The drawable is a mask: the bar
// tints it (Material's icon tint).
//
// Process-wide state: `sceneBitmaps`, the drawn glyph bitmaps by scene and size (bounded by bytes; a bar redraws its
// items on every option change, so the same glyph is asked for many times) — platform/scripts/host-state.json.
package org.astryx.platform.navigation

import org.astryx.platform.seam.AstryxTabScreenSeamTabBarIcon
import android.content.Context
import android.content.ContextWrapper
import android.graphics.Bitmap
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import android.util.Log
import android.util.LruCache
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.ReactContext
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.uimanager.ThemedReactContext
import java.util.concurrent.atomic.AtomicBoolean
import org.astryx.platform.icons.AstryxIconCache
import org.astryx.platform.icons.AstryxIconSource
import org.astryx.platform.network.AstryxProjectNetworking
import org.astryx.platform.storage.StorageNamespace
import org.astryx.platform.vector.AstryxVectorBitmap

/** An icon as the router sends it (`scene`: the glyph's drawing as a `VectorScene` JSON, spec revision 8 / tabs 3). */
internal data class NavigationIcon(val sf: String? = null, val glyph: String? = null, val image: String? = null, val scene: String? = null) {
  val isEmpty: Boolean
    get() = glyph.isNullOrEmpty() && image.isNullOrEmpty() && scene.isNullOrEmpty()

  /** What Android draws, in order: the image, else the scene, else the glyph as an app drawable (`sf` is iOS's). */
  val androidSources: List<Source>
    get() = listOfNotNull(image?.takeIf { it.isNotEmpty() }?.let { Source.Image(it) }, scene?.takeIf { it.isNotEmpty() }?.let { Source.Scene(it) }, glyph?.takeIf { it.isNotEmpty() }?.let { Source.Glyph(it) })

  sealed interface Source {
    data class Image(val uri: String) : Source
    data class Scene(val json: String) : Source
    data class Glyph(val name: String) : Source
  }

  companion object {
    fun of(map: ReadableMap?): NavigationIcon? {
      if (map == null) return null
      fun text(key: String) = if (map.hasKey(key) && !map.isNull(key)) map.getString(key)?.takeIf { it.isNotEmpty() } else null
      return NavigationIcon(text("sf"), text("glyph"), text("image"), text("scene")).takeIf { !it.isEmpty }
    }

    /** From a tab's icon record (the same rules: an empty string is absent). */
    fun of(icon: AstryxTabScreenSeamTabBarIcon): NavigationIcon? =
        NavigationIcon(
                icon.sf?.takeIf { it.isNotEmpty() },
                icon.glyph?.takeIf { it.isNotEmpty() },
                icon.image?.takeIf { it.isNotEmpty() },
                icon.scene?.takeIf { it.isNotEmpty() })
            .takeIf { !it.isEmpty }
  }
}

internal object NavigationIcons {
  private const val TAG = "AstryxNavigationIcons"
  private val refusalLogged = AtomicBoolean(false)
  private val unreadableLogged = AtomicBoolean(false)

  /** Drawn glyph bitmaps by scene JSON and size, at most [SCENE_CACHE_BYTES] of pixels; UI thread. */
  private const val SCENE_CACHE_BYTES = 2 * 1024 * 1024
  private val sceneBitmaps: LruCache<String, Bitmap> = SceneBitmapCache(SCENE_CACHE_BYTES)

  /** An LruCache bounded by the bitmaps' bytes. */
  private class SceneBitmapCache(maxBytes: Int) : LruCache<String, Bitmap>(maxBytes) {
    override fun sizeOf(key: String, value: Bitmap): Int = value.byteCount
  }

  /** The React runtime a (possibly theme-wrapped) context belongs to, or null. */
  fun runtimeOf(context: Context): ReactContext? {
    var current: Context? = context
    while (current != null) {
      if (current is ThemedReactContext) return current.reactApplicationContext
      if (current is ReactContext) return current
      current = (current as? ContextWrapper)?.baseContext
    }
    return null
  }

  /** Whether views of [context]'s runtime may draw [uri] (core's project boundary; unknown runtime: as a project). */
  fun mayLoad(context: Context, uri: String): Boolean {
    if (!AstryxIconSource.isRemote(uri) && !AstryxIconSource.isFile(uri)) return true
    val runtime = runtimeOf(context) ?: return false
    val namespace = StorageNamespace.of(runtime)
    return AstryxIconSource.mayLoad(uri, namespace == StorageNamespace.APP) { AstryxProjectNetworking.isAllowedLocalUri(runtime, namespace, it) }
  }

  /**
   * Loads [icon] as a drawable [sizePx] square (a mask the bar tints); [callback] on the UI thread — synchronously when
   * the mask is cached, bundled, on disk or a data: URI, or drawn from a scene — with null when there is nothing to draw.
   * The sources are tried in [NavigationIcon.androidSources]' order; a source that draws nothing falls to the next.
   */
  fun load(context: Context, icon: NavigationIcon?, sizePx: Int, callback: (Drawable?) -> Unit) {
    if (icon == null) return callback(null)
    loadFrom(context, icon.androidSources, 0, sizePx, callback)
  }

  private fun loadFrom(context: Context, sources: List<NavigationIcon.Source>, index: Int, sizePx: Int, callback: (Drawable?) -> Unit) {
    if (index >= sources.size) return callback(null)
    val next = { loadFrom(context, sources, index + 1, sizePx, callback) }
    when (val source = sources[index]) {
      is NavigationIcon.Source.Image -> {
        if (!mayLoad(context, source.uri)) {
          if (refusalLogged.compareAndSet(false, true)) Log.e(TAG, "a namespaced runtime's bar icon draws only masks it may read; a remote or outside file mask draws nothing")
          return next()
        }
        AstryxIconCache.load(context, source.uri, 1f) { entry ->
          if (entry == null) {
            next()
          } else {
            val drawable = BitmapDrawable(context.resources, entry.bitmap)
            drawable.setBounds(0, 0, sizePx, sizePx)
            callback(SizedDrawable(drawable, sizePx))
          }
        }
      }
      is NavigationIcon.Source.Scene -> sceneDrawable(context, source.json, sizePx)?.let(callback) ?: next()
      is NavigationIcon.Source.Glyph -> glyphDrawable(context, source.name, sizePx)?.let(callback) ?: next()
    }
  }

  /**
   * The scene drawn [sizePx] square through core's vector drawer, as a mask the bar tints (cached by scene and size), or
   * null when there is no scene or it does not read (logged once: the router sends only scenes it built, so an
   * unreadable one is a bug, not data).
   */
  private fun sceneDrawable(context: Context, scene: String?, sizePx: Int): Drawable? {
    if (scene.isNullOrEmpty() || sizePx <= 0) return null
    val key = "$sizePx:$scene"
    val bitmap =
        sceneBitmaps.get(key)
            ?: AstryxVectorBitmap.render(context, scene, sizePx)?.also { sceneBitmaps.put(key, it) }
            ?: run {
              if (unreadableLogged.compareAndSet(false, true)) Log.e(TAG, "a bar icon's scene did not read; the item draws its glyph name as an app drawable, else nothing")
              return null
            }
    val drawable = BitmapDrawable(context.resources, bitmap)
    drawable.setBounds(0, 0, sizePx, sizePx)
    return SizedDrawable(drawable, sizePx)
  }

  /** The glyph as an app drawable of that name (`ic_<glyph>` or `<glyph>`, dashes as underscores), or null. */
  private fun glyphDrawable(context: Context, glyph: String?, sizePx: Int): Drawable? {
    if (glyph.isNullOrEmpty()) return null
    val name = glyph.replace('-', '_').lowercase()
    val resources = context.resources
    for (candidate in listOf("ic_$name", name)) {
      @Suppress("DiscouragedApi") val id = resources.getIdentifier(candidate, "drawable", context.packageName)
      if (id != 0) return ContextCompat.getDrawable(context, id)?.mutate()?.let { SizedDrawable(it, sizePx) }
    }
    return null
  }
}

/** A drawable reporting a fixed square size (bars size menu icons by their intrinsic size). */
private class SizedDrawable(private val inner: Drawable, private val size: Int) : android.graphics.drawable.DrawableWrapper(inner) {
  override fun getIntrinsicWidth(): Int = size

  override fun getIntrinsicHeight(): Int = size
}

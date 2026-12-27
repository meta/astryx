// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Theme icon masks decoded once per process, behind AstryxIconView and the AstryxIcons
// module (the iOS twin is ios/icons/AstryxIconCache.mm; src/specs/AstryxIconViewNativeComponent.ts says why Image is
// not).
//
// - Synchronous sources, decoded on the caller's thread (a 24–72 px PNG, well under a millisecond): a drawable
//   resource name (a release build's bundled assets: resolveAssetSource gives the resource name, no scheme),
//   `file://`, a bare path, `asset:/…` and `data:` URIs.
// - http(s) (Metro's `/assets/…` in a development bundle or a namespaced runtime): fetched once over OkHttp; every waiter
//   for the same key is called from that one fetch, on the main thread. Nothing is ever refetched. The HTTP client is
//   the engine's ([httpClientFactory]; React Native installs its own OkHttp client), else a plain one. Engine-neutral:
//   no React Native type here.
// - Keyed by (URI, scale): the same PNG at @2x and @3x are two bitmaps. An LruCache sized at 1/16 of the app's memory
//   class holds them; an evicted mask is reloaded when next asked, and `count` follows evictions (`entryRemoved`).
package org.astryx.platform.icons

import android.app.ActivityManager
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.util.Log
import android.util.LruCache
import org.astryx.platform.LogRedaction
import java.io.File
import java.io.IOException
import okhttp3.Call
import okhttp3.Callback
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response

internal object AstryxIconCache {
  private const val TAG = "AstryxIcons"

  class Entry(val bitmap: Bitmap)

  private var cache: LruCache<String, Entry>? = null
  private val waiters = HashMap<String, MutableList<(Entry?) -> Unit>>()
  private val main = Handler(Looper.getMainLooper())
  /** Makes the client remote masks load through; set by the engine before its first remote mask (read once). */
  @Volatile var httpClientFactory: (() -> OkHttpClient)? = null
  private val client: OkHttpClient by lazy { httpClientFactory?.invoke() ?: OkHttpClient() }
  @Volatile var count: Int = 0
    private set

  /** Whether `uri` is remote (http or https): the only kind worth prefetching; a local mask decodes synchronously when asked. */
  fun isRemote(uri: String): Boolean = uri.startsWith("http://") || uri.startsWith("https://")

  private fun key(uri: String, scale: Float): String = "$uri#${if (scale > 0) scale else 1f}"

  private fun cache(context: Context): LruCache<String, Entry> {
    synchronized(this) {
      cache?.let { return it }
      val memoryClass = (context.applicationContext.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager)?.memoryClass ?: 64
      val created = object : LruCache<String, Entry>(memoryClass * 1024 * 1024 / 16) {
        override fun sizeOf(key: String, value: Entry): Int = value.bitmap.byteCount

        override fun entryRemoved(evicted: Boolean, key: String, oldValue: Entry, newValue: Entry?) {
          // Evicted, or removed: one mask fewer. A replacement (newValue != null) keeps the key counted.
          if (newValue == null) synchronized(this@AstryxIconCache) { if (count > 0) count -= 1 }
        }
      }
      cache = created
      return created
    }
  }

  /** The decoded mask for (uri, scale), or null. */
  fun cached(context: Context, uri: String, scale: Float): Entry? = cache(context).get(key(uri, scale))

  private fun store(context: Context, key: String, entry: Entry) {
    val c = cache(context)
    synchronized(this) {
      if (c.get(key) == null) count += 1
      c.put(key, entry)
    }
  }

  /**
   * The mask for (uri, scale): cached, decoded now (a local source), or fetched once (http). `completion` runs on the
   * calling thread for the first two, on the main thread for a fetch; null when the mask cannot be loaded.
   */
  fun load(context: Context, uri: String, scale: Float, completion: (Entry?) -> Unit) {
    val key = key(uri, scale)
    cache(context).get(key)?.let { completion(it); return }
    if (!isRemote(uri)) {
      val entry = decodeLocal(context, uri)
      if (entry != null) store(context, key, entry) else Log.e(TAG, "no icon mask at ${LogRedaction.url(uri)}")
      completion(entry)
      return
    }
    val first: Boolean
    synchronized(waiters) {
      val list = waiters.getOrPut(key) { mutableListOf() }
      first = list.isEmpty()
      list.add(completion)
    }
    if (!first) return
    client.newCall(Request.Builder().url(uri).build()).enqueue(object : Callback {
      override fun onFailure(call: Call, e: IOException) {
        Log.e(TAG, "icon mask ${LogRedaction.url(uri)} did not load: ${LogRedaction.text(e.message)}")
        finish(context, key, null)
      }

      override fun onResponse(call: Call, response: Response) {
        val entry = response.use { r ->
          if (!r.isSuccessful) { Log.e(TAG, "icon mask ${LogRedaction.url(uri)} did not load (${r.code})"); null }
          else r.body?.bytes()?.let { bytes -> decodeBytes(bytes) }
        }
        finish(context, key, entry)
      }
    })
  }

  private fun finish(context: Context, key: String, entry: Entry?) {
    main.post {
      if (entry != null) store(context, key, entry)
      val list = synchronized(waiters) { waiters.remove(key) } ?: return@post
      for (completion in list) completion(entry)
    }
  }

  private fun decodeBytes(bytes: ByteArray): Entry? {
    val options = BitmapFactory.Options().apply { inScaled = false }
    val bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size, options) ?: return null
    return Entry(bitmap)
  }

  private fun decodeLocal(context: Context, uri: String): Entry? {
    return try {
      when {
        uri.startsWith("data:") -> {
          val comma = uri.indexOf(',')
          if (comma < 0) null else decodeBytes(Base64.decode(uri.substring(comma + 1), Base64.DEFAULT))
        }
        uri.startsWith("file://") -> File(Uri.parse(uri).path ?: return null).readBytes().let { decodeBytes(it) }
        uri.startsWith("/") -> File(uri).readBytes().let { decodeBytes(it) }
        uri.startsWith("asset:/") -> context.assets.open(uri.removePrefix("asset:/").trimStart('/')).use { decodeBytes(it.readBytes()) }
        !uri.contains("://") -> {
          // A bundled asset by drawable resource name (React Native's release assets on Android).
          val id = context.resources.getIdentifier(uri, "drawable", context.packageName)
          if (id == 0) null
          else {
            val options = BitmapFactory.Options().apply { inScaled = false }
            BitmapFactory.decodeResource(context.resources, id, options)?.let { Entry(it) }
          }
        }
        else -> null
      }
    } catch (e: Exception) {
      Log.e(TAG, "icon mask ${LogRedaction.url(uri)} did not decode: ${LogRedaction.text(e.message)}")
      null
    }
  }
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxWebData on Android: the runtime's shared web data and how long it lives
// (src/specs/web/NativeAstryxWebData.ts; docs/architecture/web-storage-policy.md; the iOS twin is ios/web/AstryxWebData.mm).
//
// - `clear` (version 2, web view revision 9; AstryxWebStoreRule.kt): the calling runtime's page store emptied now, on
//   the main thread. The app's runtime: its page profile `astryx-app-pages` — its web storage (`Profile.webStorage.deleteAllData()`:
//   Local Storage, IndexedDB, the Cache API), its HTTP cache (a throwaway `WebView` set to the profile, `clearCache(true)`,
//   `destroy()`: the cache is per profile and reachable only through a view) and its cookies (`removeAllCookies` then
//   `flush()`) — plus, of WebView's DEFAULT profile, its web storage, HTTP cache and HTTP-auth entries
//   (`WebViewDatabase.clearHttpAuthUsernamePassword()`; pages of a binary before revision 9 wrote there, as the fallback's
//   pages still do) and NEVER its cookies: that CookieManager is React Native's cookie jar (fetch, AstryxCookies), which
//   version 1 wiped — an app on cookie sessions was signed out by its last page's close. A namespaced runtime's clear is its
//   `astryx-<namespace>` profile (its own cookie manager and web storage, and a throwaway view set to that profile for
//   the cache), the same store as the project's fetch by design. The result follows the cookie removal's callback.
//   Ephemeral views (a profile of their own, AstryxEmbedSession.kt) are not touched. WebView keeps no form data since
//   API 26. Without MULTI_PROFILE (the fallback) the app's clear is the default profile's web storage, HTTP cache and
//   HTTP-auth entries only, logged once.
// - `clear` in the app's runtime (version 3; docs/architecture/http-cache-policy.md): also the runtime's network caches,
//   beside the store — React Native's OkHttp cache (`<cacheDir>/http-cache`: fetch, XMLHttpRequest, image downloads) and
//   Fresco's memory caches and its main and small-image disk caches, off the main thread and bounded at 5 s
//   (network/AstryxAppCaches.kt) — and the result says what it emptied (`isHttpCacheCleared`, `isImageCacheCleared`).
//   The explicit clear only: the lifetime rule's clear stays the store's.
// - `setPolicy({clearsWhenLastViewCloses})`: per namespace (AstryxWebDataLifetime, pure and JVM-tested): AstryxWebView
//   reports every shared-store view coming up and going; under the policy the first view up writes a pending mark
//   (`files/AstryxWeb/web-data-pending/<namespace>`, in filesDir and not no_backup for the reason AstryxEphemeralProfiles
//   gives: a restored backup is swept too), the last one to go schedules the clear for the next main-thread turn (a view
//   replaced in the same frame clears nothing), and a clear that ends with no view up removes the mark.
// - The start sweep (AstryxWebStartup, the content provider that also sweeps ephemeral profiles): once the main thread is
//   idle, every namespace with a pending mark and no view up is cleared before any page could show, whether or not
//   JavaScript sets the policy again in this process; `setPolicy` on sweeps the same way.
package org.astryx.platform.web

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableMap
import org.astryx.platform.AstryxReactModuleHost
import org.astryx.platform.NativeAstryxWebDataSpec
import org.astryx.platform.SeamGlue
import org.astryx.platform.booleanOrNull
import org.astryx.platform.seam.AstryxWebDataSeamClearRequest
import org.astryx.platform.seam.AstryxWebDataSeamPolicyRequest
import org.astryx.platform.seam.AstryxWebDataSeamResult
import org.astryx.platform.seam.AstryxWebDataModule as WebDataSeam

/**
 * Public: the React Native module `AstryxWebData`, created by name through the package; its contract is the JavaScript
 * spec. The work is `seam` (AstryxWebDataWork, the generated `AstryxWebDataModule` interface); each method below decodes
 * the request map into its record and encodes the record it settles into the result map.
 */
public class AstryxWebDataModule(reactContext: ReactApplicationContext) : NativeAstryxWebDataSpec(reactContext) {
  override fun getName(): String = NAME

  /** The module's work, behind its native seam (AstryxWebDataWork): web data of this runtime's namespace. */
  internal val seam: WebDataSeam = AstryxWebDataWork(AstryxReactModuleHost(reactContext))

  override fun getTypedExportedConstants(): Map<String, Any> = mapOf("version" to seam.constants().version.toInt())

  override fun clear(request: ReadableMap, promise: Promise): Unit =
      seam.clear(AstryxWebDataSeamClearRequest(detail = request.booleanOrNull("detail")), SeamGlue.promise(promise) { encode(it) })

  // `clearsWhenLastViewCloses` absent or null reads as false.
  override fun setPolicy(request: ReadableMap, promise: Promise): Unit =
      seam.setPolicy(
          AstryxWebDataSeamPolicyRequest(clearsWhenLastViewCloses = request.hasKey("clearsWhenLastViewCloses") && !request.isNull("clearsWhenLastViewCloses") && request.getBoolean("clearsWhenLastViewCloses")),
          SeamGlue.promise(promise) { encode(it) })

  /** The record as the result map the module has always resolved (the cache flags only when the record has them). */
  private fun encode(r: AstryxWebDataSeamResult): WritableMap =
      Arguments.createMap().apply {
        putString("status", r.status)
        putString("reason", r.reason)
        putString("message", r.message)
        r.isHttpCacheCleared?.let { putBoolean("isHttpCacheCleared", it) }
        r.isImageCacheCleared?.let { putBoolean("isImageCacheCleared", it) }
      }

  internal companion object {
    const val NAME = "AstryxWebData"
    const val MODULE_VERSION = AstryxWebDataWork.MODULE_VERSION
  }
}

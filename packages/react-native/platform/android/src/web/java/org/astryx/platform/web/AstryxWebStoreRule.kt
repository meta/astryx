// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Where the app runtime's shared-store web views keep their data on Android, and what
// AstryxWebData's clear reaches (web view revision 9; docs/architecture/web-storage-policy.md §2.6). Pure: JVM-tested
// (AstryxWebStoreRuleTest); the effects live in AstryxWebView (the profile set on the view) and AstryxWebDataStore (the
// clear). The iOS twin is the page store in ios/web/AstryxWebView.mm and ios/web/AstryxWebData.mm.
//
// The problem it closes: until revision 8 the app's shared-store page views lived in WebView's DEFAULT profile, whose
// CookieManager is also React Native's cookie jar (ForwardingCookieHandler → CookieManager.getInstance(); AstryxCookies
// reads the same store). `AstryxWebData.clear()` and `setPolicy({clearsWhenLastViewCloses})` therefore emptied the
// app's own network session: an app whose certificate renewal or API calls authenticate through cookies alone (no
// Authorization header) was silently signed out the first time its last page closed.
//
// From revision 9 the app's shared-store page views use a profile of their own — `astryx-app-pages` (AndroidX WebKit
// ProfileStore, MULTI_PROFILE) — and the clear acts on that profile only: its cookies, web storage and HTTP cache. The
// default profile's cookies (the runtime's network jar) are never touched. The default profile's web storage, HTTP
// cache and HTTP-auth entries are still emptied by the clear: pages of a binary before revision 9 wrote there, and so
// do the fallback's pages below — nothing of a page is left behind by an upgrade.
//
// Fallback (a WebView without MULTI_PROFILE): the page views stay on the default profile, with NO page storage
// (`allowsPageStorage` is read as false whatever the caller said: DOM storage off, the page-storage-off script, the
// HTTP cache not read), so a page can leave only its cookies and HTTP-cache entries there; the clear empties the
// default profile's web storage, HTTP cache and HTTP-auth entries and never its cookies; the fallback is logged once
// per process, and `AstryxWebViewInfo`'s `pageProfile` constant reads false so an app can tell. Namespaced runtimes are
// unchanged: a project's web views share the project's profile (`astryx-<namespace>`) with the project's fetch by
// design (the project is the isolation unit; its `clear()` is the project's own sign-out).
package org.astryx.platform.web

import org.astryx.platform.storage.StorageSpace

internal object AstryxWebStoreRule {
  /** The app runtime's page profile (AndroidX WebKit ProfileStore): its shared-store web views' cookies, storage and cache. */
  const val PAGE_PROFILE = "astryx-app-pages"

  /**
   * The AndroidX WebKit profile a shared-store (non-ephemeral) view of `namespace` is set to: the app's page profile
   * (with MULTI_PROFILE), a project's `astryx-<namespace>`; null for WebView's default profile — the app's fallback
   * without MULTI_PROFILE (a project without it is refused by the caller: `refusesWithoutProfiles`).
   */
  fun profileFor(namespace: String, multiProfile: Boolean): String? =
      if (namespace == StorageSpace.APP) (if (multiProfile) PAGE_PROFILE else null) else StorageSpace.webProfileName(namespace)

  /** Whether a shared-store view of `namespace` loads nothing without MULTI_PROFILE: a project's (its data must stay apart from the app's); the app's falls back instead. */
  fun refusesWithoutProfiles(namespace: String): Boolean = namespace != StorageSpace.APP

  /** Whether the app's shared-store views run in the fallback (the default profile, no page storage). */
  fun isFallback(namespace: String, multiProfile: Boolean): Boolean = namespace == StorageSpace.APP && !multiProfile

  /** What `allowsPageStorage` is read as: never true in the fallback, where the page would write into the runtime's own profile. */
  fun pageStorageAllowed(requested: Boolean, fallback: Boolean): Boolean = requested && !fallback

  /**
   * Whether a view's profile loses its HTTP cache when the view goes (`WebView.clearCache(true)` before `destroy()`): a
   * shared-store view that ran with no page storage — Chromium's `LOAD_NO_CACHE` skips cache reads but still writes
   * every cacheable response to the profile's disk cache (measured; the lane's item-1 proof), so the close deletes it.
   * An ephemeral view's scrub (AstryxEphemeralProfiles.scrub) already covers the ephemeral case.
   */
  fun clearsCacheOnClose(ephemeral: Boolean, pageStorage: Boolean): Boolean = !ephemeral && !pageStorage

  /**
   * What AstryxWebData's clear reaches for `namespace`: `profile`'s cookies, web storage and HTTP cache (null: no named
   * profile), and of WebView's default profile its web storage, HTTP cache and HTTP-auth entries where `defaultData` is
   * true — never the default profile's cookies (`defaultCookies` is false in every plan: that jar is React Native's).
   */
  data class ClearPlan(val profile: String?, val defaultData: Boolean, val defaultCookies: Boolean, val fallback: Boolean)

  fun clearPlan(namespace: String, multiProfile: Boolean): ClearPlan {
    if (namespace != StorageSpace.APP) {
      return ClearPlan(profile = StorageSpace.webProfileName(namespace), defaultData = false, defaultCookies = false, fallback = false)
    }
    return if (multiProfile) ClearPlan(profile = PAGE_PROFILE, defaultData = true, defaultCookies = false, fallback = false)
    else ClearPlan(profile = null, defaultData = true, defaultCookies = false, fallback = true)
  }

  const val FALLBACK_MESSAGE =
      "This device's WebView has no profiles (MULTI_PROFILE): the app's web pages run in WebView's default profile with no page storage, and AstryxWebData clears that profile's web storage and HTTP cache (shared with any other WebView of the app) but never its cookies (the app's own network jar)."
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit test of the web store rule (AstryxWebStoreRule; web view revision 9, docs/architecture/web-storage-policy.md
// §2.6): the app's shared-store views get the page profile where WebView has profiles and fall back to the default
// profile with no page storage where it has none; a project's views need their own profile or load nothing; a view with
// no page storage drops its HTTP cache when it goes; and AstryxWebData's clear never reaches the default profile's
// cookies (React Native's jar) in any plan.
package org.astryx.platform.web

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** A project runtime's namespace: its web profile is the namespace with the platform's `astryx-` prefix. */
private const val PROJECT = "preview-0123456789abcdef"

class AstryxWebStoreRuleTest {
  @Test
  fun appViewsUseThePageProfileWithProfilesAndTheDefaultProfileWithout() {
    assertEquals("astryx-app-pages", AstryxWebStoreRule.profileFor("app", multiProfile = true))
    assertNull(AstryxWebStoreRule.profileFor("app", multiProfile = false))
    assertFalse(AstryxWebStoreRule.refusesWithoutProfiles("app"))
    assertFalse(AstryxWebStoreRule.isFallback("app", multiProfile = true))
    assertTrue(AstryxWebStoreRule.isFallback("app", multiProfile = false))
  }

  @Test
  fun thePageProfileNeverCollidesWithAProjectOrEphemeralProfile() {
    val project = AstryxWebStoreRule.profileFor(PROJECT, multiProfile = true)
    assertEquals("astryx-$PROJECT", project)
    assertFalse(AstryxWebStoreRule.PAGE_PROFILE.startsWith(AstryxEphemeralProfiles.PREFIX))
    assertFalse(AstryxWebStoreRule.PAGE_PROFILE.startsWith("astryx-${PROJECT.substringBefore('-')}-"))
    assertFalse(AstryxWebStoreRule.PAGE_PROFILE.startsWith("astryx-unbound-"))
  }

  @Test
  fun projectViewsKeepTheirProfileAndRefuseWithoutProfiles() {
    assertEquals("astryx-$PROJECT", AstryxWebStoreRule.profileFor(PROJECT, multiProfile = false))
    assertTrue(AstryxWebStoreRule.refusesWithoutProfiles("preview-0123456789abcdef"))
    assertFalse(AstryxWebStoreRule.isFallback("preview-0123456789abcdef", multiProfile = false))
  }

  @Test
  fun pageStorageIsNeverAllowedInTheFallback() {
    assertTrue(AstryxWebStoreRule.pageStorageAllowed(requested = true, fallback = false))
    assertFalse(AstryxWebStoreRule.pageStorageAllowed(requested = false, fallback = false))
    assertFalse(AstryxWebStoreRule.pageStorageAllowed(requested = true, fallback = true))
    assertFalse(AstryxWebStoreRule.pageStorageAllowed(requested = false, fallback = true))
  }

  @Test
  fun aSharedStoreViewWithNoPageStorageDropsItsCacheWhenItGoes() {
    // Item 1: LOAD_NO_CACHE still writes the HTTP cache, so the close deletes it.
    assertTrue(AstryxWebStoreRule.clearsCacheOnClose(ephemeral = false, pageStorage = false))
    assertFalse(AstryxWebStoreRule.clearsCacheOnClose(ephemeral = false, pageStorage = true))
    // Ephemeral views are scrubbed by AstryxEphemeralProfiles, whatever their page storage.
    assertFalse(AstryxWebStoreRule.clearsCacheOnClose(ephemeral = true, pageStorage = false))
    assertFalse(AstryxWebStoreRule.clearsCacheOnClose(ephemeral = true, pageStorage = true))
  }

  @Test
  fun theAppClearReachesThePageProfileAndTheDefaultProfilesDataButNeverItsCookies() {
    val plan = AstryxWebStoreRule.clearPlan("app", multiProfile = true)
    assertEquals("astryx-app-pages", plan.profile)
    assertTrue(plan.defaultData)
    assertFalse(plan.defaultCookies)
    assertFalse(plan.fallback)
  }

  @Test
  fun theFallbackClearReachesTheDefaultProfilesDataOnlyAndSaysSo() {
    val plan = AstryxWebStoreRule.clearPlan("app", multiProfile = false)
    assertNull(plan.profile)
    assertTrue(plan.defaultData)
    assertFalse(plan.defaultCookies)
    assertTrue(plan.fallback)
  }

  @Test
  fun aProjectClearIsItsOwnProfileOnly() {
    for (multi in listOf(true, false)) {
      val plan = AstryxWebStoreRule.clearPlan("preview-0123456789abcdef", multi)
      assertEquals("astryx-$PROJECT", plan.profile)
      assertFalse(plan.defaultData)
      assertFalse(plan.defaultCookies)
      assertFalse(plan.fallback)
    }
  }

  @Test
  fun noPlanEverTouchesTheDefaultProfilesCookies() {
    for (namespace in listOf("app", "preview-0123456789abcdef", "unbound-0123456789abcdef")) {
      for (multi in listOf(true, false)) assertFalse(AstryxWebStoreRule.clearPlan(namespace, multi).defaultCookies)
    }
  }

  @Test
  fun theFallbackMessageNamesTheFeatureAndTheJar() {
    assertTrue(AstryxWebStoreRule.FALLBACK_MESSAGE.contains("MULTI_PROFILE"))
    assertTrue(AstryxWebStoreRule.FALLBACK_MESSAGE.contains("never"))
    assertTrue(AstryxWebStoreRule.FALLBACK_MESSAGE.contains("cookies"))
  }
}

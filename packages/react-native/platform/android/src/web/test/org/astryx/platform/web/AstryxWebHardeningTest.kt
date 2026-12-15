// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit test of when a web view may run page JavaScript (AstryxWebHardening.scriptsAllowed): a namespaced runtime's only
// where the WebView injects the hardening script at document start. The WebView behaviour itself is emulator evidence.
package org.astryx.platform.web

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxWebHardeningTest {
  @Test
  fun projectWebViewsRunScriptsOnlyWithDocumentStartScripts() {
    assertTrue(AstryxWebHardening.scriptsAllowed(project = true, documentStartScripts = true))
    assertFalse(AstryxWebHardening.scriptsAllowed(project = true, documentStartScripts = false))
  }

  @Test
  fun theAppsOwnWebViewsAlwaysRunScripts() {
    assertTrue(AstryxWebHardening.scriptsAllowed(project = false, documentStartScripts = true))
    assertTrue(AstryxWebHardening.scriptsAllowed(project = false, documentStartScripts = false))
  }

  @Test
  fun aBundleViewIsRefusedWithoutChannelIsolationFirstAndWithoutBundleServiceSecond() {
    // Step D of the Android bundled-viewer plan: the bridge fallback never runs a bundle's page, whatever else the binary can do.
    val channel = AstryxWebHardening.bundleViewRefusal(channelIsolation = false, servesBundles = true)
    assertEquals("unsupported", channel?.first)
    assertTrue(channel?.second?.contains("channelIsolation") == true)
    assertEquals(channel, AstryxWebHardening.bundleViewRefusal(channelIsolation = false, servesBundles = false))
    val served = AstryxWebHardening.bundleViewRefusal(channelIsolation = true, servesBundles = false)
    assertEquals("unsupported", served?.first)
    assertTrue(served?.second?.contains("bundledOrigin") == true)
    assertNull(AstryxWebHardening.bundleViewRefusal(channelIsolation = true, servesBundles = true))
  }

  @Test
  fun channelIsolationNeedsDocumentStartScriptsAndWebMessageListener() {
    assertTrue(AstryxWebHardening.channelIsolation(documentStartScripts = true, webMessageListener = true))
    assertFalse(AstryxWebHardening.channelIsolation(documentStartScripts = false, webMessageListener = true))
    assertFalse(AstryxWebHardening.channelIsolation(documentStartScripts = true, webMessageListener = false))
    assertFalse(AstryxWebHardening.channelIsolation(documentStartScripts = false, webMessageListener = false))
  }

  @Test
  fun theHardeningScriptIsTheSharedCopy() {
    assertTrue(AstryxWebHardening.SOURCE.contains("RTCPeerConnection"))
    assertTrue(AstryxWebHardening.SOURCE.contains("blocked-preconnect"))
  }
}

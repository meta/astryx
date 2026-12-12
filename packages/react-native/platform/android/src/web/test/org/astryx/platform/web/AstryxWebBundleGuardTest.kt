// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit test of a bundle view's network block (AstryxWebBundleGuard; docs/architecture/web-bundled-origin.md §7, step
// C): every network scheme from any frame is blocked, a page-made `about:`/`blob:`/`data:` document loads in a subframe
// only, the bundle origin (step A) is the one thing served, and the document-start script names the primitives
// interception never sees.
package org.astryx.platform.web

import org.astryx.platform.web.AstryxWebBundleGuard.Verdict
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxWebBundleGuardTest {
  @Test
  fun everyNetworkSchemeIsBlockedFromEveryFrameWhateverTheHost() {
    for (scheme in listOf("http", "https", "HTTPS", "ws", "wss", "ftp", "file", "content", "javascript", "intent", "", "nonsense")) {
      for (host in listOf("example.com", "10.0.2.2", "localhost", "viewer.astryx-bundle.invalid", null)) {
        for (mainFrame in listOf(true, false)) {
          assertEquals("$scheme://$host main=$mainFrame", Verdict.BLOCK, AstryxWebBundleGuard.verdict(scheme, host, mainFrame, bundleHost = null))
        }
      }
    }
    assertEquals(Verdict.BLOCK, AstryxWebBundleGuard.verdict(null, null, mainFrame = false, bundleHost = null))
  }

  @Test
  fun pageMadeDocumentsLoadInSubframesOnly() {
    for (scheme in listOf("about", "blob", "data", "DATA")) {
      assertEquals(scheme, Verdict.ALLOW, AstryxWebBundleGuard.verdict(scheme, null, mainFrame = false, bundleHost = null))
      assertEquals(scheme, Verdict.BLOCK, AstryxWebBundleGuard.verdict(scheme, null, mainFrame = true, bundleHost = null))
    }
  }

  @Test
  fun theBundleOriginIsServedAndNothingElseOnThatSchemeIs() {
    val host = "viewer.astryx-bundle.invalid"
    assertEquals(Verdict.SERVE, AstryxWebBundleGuard.verdict("https", host, mainFrame = true, bundleHost = host))
    assertEquals(Verdict.SERVE, AstryxWebBundleGuard.verdict("https", "Viewer.Astryx-Bundle.INVALID", mainFrame = false, bundleHost = host))
    assertEquals("the origin is https only", Verdict.BLOCK, AstryxWebBundleGuard.verdict("http", host, mainFrame = true, bundleHost = host))
    assertEquals("another bundle's host", Verdict.BLOCK, AstryxWebBundleGuard.verdict("https", "other.astryx-bundle.invalid", mainFrame = false, bundleHost = host))
    assertEquals(Verdict.BLOCK, AstryxWebBundleGuard.verdict("https", "example.com", mainFrame = false, bundleHost = host))
    assertEquals("a socket to the bundle host is still a network", Verdict.BLOCK, AstryxWebBundleGuard.verdict("wss", host, mainFrame = false, bundleHost = host))
    assertEquals(Verdict.BLOCK, AstryxWebBundleGuard.verdict("https", null, mainFrame = false, bundleHost = host))
  }

  @Test
  fun theNetworkSchemesAreTheRuleListsIOSCompiles() {
    for (scheme in listOf("http", "https", "ws", "wss", "ftp", "file", "HTTP")) assertTrue(scheme, AstryxWebBundleGuard.isNetworkScheme(scheme))
    for (scheme in listOf("about", "blob", "data", "content", null, "")) assertFalse(scheme ?: "null", AstryxWebBundleGuard.isNetworkScheme(scheme))
  }

  @Test
  fun theNetworkOffScriptRemovesWhatInterceptionNeverSees() {
    val source = AstryxWebBundleGuard.NETWORK_OFF_SOURCE
    assertTrue(source.contains("'WebSocket'"))
    assertTrue(source.contains("'EventSource'"))
    assertTrue(source.contains("sendBeacon"))
    assertTrue(source.contains("__astryxBundleNetworkOff"))
    // Strict, self-contained, idempotent: the shape the hardening scripts share.
    assertTrue(source.trimStart().startsWith("(function () {"))
    assertTrue(source.contains("'use strict'"))
    assertTrue(source.trimEnd().endsWith("})();"))
    assertFalse("WebRTC stays the hardening script's", source.contains("RTCPeerConnection"))
  }

  @Test
  fun theBlockNotInstalledMessageSaysNothingLoads() {
    assertTrue(AstryxWebBundleGuard.BLOCK_NOT_INSTALLED_MESSAGE.contains("nothing loads"))
  }
}

// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of the web view's navigation order and client-certificate choice (AstryxWebNavigation), against the
// iOS behaviour (AstryxWebView.mm decidePolicyForNavigationAction / didReceiveAuthenticationChallenge).
package org.astryx.platform.web

import org.astryx.platform.AstryxSecureWindow
import org.astryx.platform.web.AstryxWebNavigation.Step
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxWebNavigationTest {
  private fun step(
      scheme: String = "https",
      mainFrame: Boolean = true,
      gesture: Boolean = true,
      pinned: Boolean = false,
      underPin: Boolean = true,
      allowed: Boolean = true,
      schemeAllowed: Boolean = false,
      localHost: Boolean = false,
  ) = AstryxWebNavigation.decide(scheme, mainFrame, gesture, pinned, underPin, allowed, schemeAllowed, localHost)

  @Test
  fun aPersonsHttpLinkToAnotherOriginOpensOutsideNotDropped() {
    // The cleartext rule does not cancel it silently before the external hand-off.
    assertEquals(Step.OPEN_EXTERNAL, step(scheme = "http", allowed = false, localHost = false))
    assertEquals(Step.OPEN_EXTERNAL, step(scheme = "https", allowed = false))
  }

  @Test
  fun theCleartextRuleAppliesOnlyToWhatStaysInTheViewAndSaysSo() {
    assertEquals(Step.CLEARTEXT_REFUSED, step(scheme = "http", allowed = true, localHost = false))
    assertEquals(Step.CLEARTEXT_REFUSED, step(scheme = "http", allowed = false, gesture = false, localHost = false)) // a script's navigation stays
    assertEquals(Step.CANCEL, step(scheme = "http", mainFrame = false, localHost = false)) // a subframe: no page error
    assertEquals(Step.ALLOW, step(scheme = "http", allowed = true, localHost = true))
  }

  @Test
  fun thePinComesFirstForWebNavigations() {
    assertEquals(Step.BLOCK_PIN, step(scheme = "http", pinned = true, underPin = false, allowed = false))
    assertEquals(Step.BLOCK_PIN, step(pinned = true, underPin = false, gesture = false))
    assertEquals(Step.ALLOW, step(pinned = true, underPin = true))
    assertEquals(Step.ALLOW, step(pinned = true, underPin = false, mainFrame = false)) // the pin is main-frame only
  }

  @Test
  fun nonWebSchemesOpenOnlyFromAPersonsMainFrameLink() {
    assertEquals(Step.OPEN_EXTERNAL, step(scheme = "mailto", schemeAllowed = true))
    assertEquals(Step.BLOCK_SCHEME, step(scheme = "intent", schemeAllowed = false))
    assertEquals(Step.CANCEL, step(scheme = "mailto", schemeAllowed = true, gesture = false))
    assertEquals(Step.CANCEL, step(scheme = "mailto", schemeAllowed = true, mainFrame = false))
    assertEquals(Step.ALLOW, step(scheme = "about", allowed = false, gesture = false))
  }

  @Test
  fun theAppsWebViewPresentsTheAppIdentityOnlyToItsPinnedOriginWhenDeclared() {
    val origin = AstryxWebNavigation.requestOrigin("WWW.Example.com", 443)
    assertEquals("https://www.example.com", origin)
    assertEquals("https://www.example.com:8443", AstryxWebNavigation.requestOrigin("www.example.com", 8443))
    assertNull(AstryxWebNavigation.requestOrigin(null, 443))
    // Declared + pinned origin → app; another host, no pin, or not declared → nothing.
    assertEquals("app", AstryxWebNavigation.identityNamespace("app", "app", true, "https://www.example.com", origin))
    assertNull(AstryxWebNavigation.identityNamespace("app", "app", true, "https://www.example.com", "https://cdn.example.com"))
    // Ask 21: a page the view was pinned to may redirect anywhere, but a challenge from an identity host that is not the
    // pinned origin (a redirect from an untrusted page to an internal host, a subresource, a frame) gets no certificate.
    assertNull(AstryxWebNavigation.identityNamespace("app", "app", true, "https://public.example.com", "https://intranet.example.com"))
    assertNull(AstryxWebNavigation.identityNamespace("app", "app", true, "https://intranet.example.com", "https://api.intranet.example.com"))
    assertNull(AstryxWebNavigation.identityNamespace("app", "app", true, null, origin))
    assertNull(AstryxWebNavigation.identityNamespace("app", "app", false, "https://www.example.com", origin))
    // A Preview project's view presents nothing on Android (WebView's answer table is process-wide; redirect hops pass no hook).
    assertNull(AstryxWebNavigation.identityNamespace("preview-ab12", "app", false, null, "https://other.example.com"))
    assertNull(AstryxWebNavigation.identityNamespace("preview-ab12", "app", true, "https://other.example.com", "https://other.example.com"))
  }

  @Test
  fun aWindowTheAppHadMadeSecureStaysSecureAfterTheLastHold() {
    assertTrue(AstryxSecureWindow.clearsOnLastRelease(wasSecureBeforeFirstHold = false))
    assertFalse(AstryxSecureWindow.clearsOnLastRelease(wasSecureBeforeFirstHold = true))
  }
}

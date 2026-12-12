// Copyright (c) Meta Platforms, Inc. and affiliates.

// The trusted-origin matcher's vectors, word for word as iOS's (AstryxPreviewNormalizedOrigin /
// AstryxPreviewOriginInList XCTest), over the package's public suffix table (the wildcard cases need it; without it
// no wildcard matches: AstryxPublicSuffixAbsentTest).
package org.astryx.platform

import org.astryx.platform.network.AstryxPublicSuffix
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test

class AstryxTrustedOriginsTest {
  @Test
  fun normalise() {
    assertEquals("https://x.example", AstryxTrustedOrigins.normalizedOrigin("HTTPS://X.Example:443/"))
    assertEquals("http://127.0.0.1", AstryxTrustedOrigins.normalizedOrigin("http://127.0.0.1:80"))
    assertEquals("http://127.0.0.1:8090", AstryxTrustedOrigins.normalizedOrigin("http://127.0.0.1:8090/"))
    for (none in listOf("https://x.example/app", "https://x.example?a=1", "https://x.example#f", "https://u@x.example", "https://x.example.", "ftp://x.example", "x.example", "")) {
      assertNull(none, AstryxTrustedOrigins.normalizedOrigin(none))
    }
  }

  @Test
  fun exactEntries() {
    for (entry in listOf("https://x.example", "https://x.example/", "https://x.example:443", "HTTPS://X.EXAMPLE")) {
      assertTrue(entry, AstryxTrustedOrigins.originInList("https://x.example", listOf(entry)))
    }
    assertFalse(AstryxTrustedOrigins.originInList("https://x.example:8443", listOf("https://x.example")))
    assertFalse(AstryxTrustedOrigins.originInList("http://x.example", listOf("https://x.example")))
    assertFalse(AstryxTrustedOrigins.originInList("https://x.example", listOf("https://x.example/app")))
  }

  @Test
  fun wildcards() {
    assumeTrue("the package carries the Public Suffix List", AstryxPublicSuffix.hasTable())
    assertTrue(AstryxTrustedOrigins.originInList("https://a.preview.example.org", listOf("*.example.org")))
    assertTrue(AstryxTrustedOrigins.originInList("https://A.Example.org:443", listOf("*.EXAMPLE.org")))
    assertFalse(AstryxTrustedOrigins.originInList("https://example.org", listOf("*.example.org")))
    assertFalse(AstryxTrustedOrigins.originInList("http://a.example.org", listOf("*.example.org")))
    for (entry in listOf("*.com", "*.co.uk", "*.github.io", "*.org", "*.")) {
      for (origin in listOf("https://anything.co.uk", "https://someone.github.io", "https://a.example.com")) {
        assertFalse("$entry / $origin", AstryxTrustedOrigins.originInList(origin, listOf(entry)))
      }
    }
  }

  @Test
  fun theProjectOriginDropsTheDefaultPort() {
    assertEquals("https://x.example", AstryxTrustedOrigins.originOf("HTTPS", "X.example", 443))
    assertEquals("http://10.0.2.2:18731", AstryxTrustedOrigins.originOf("http", "10.0.2.2", 18731))
    assertEquals("http://localhost", AstryxTrustedOrigins.originOf("http", "localhost", -1))
  }
}

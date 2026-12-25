// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of a package without the Public Suffix List (no `public-suffix.txt` Java resource): the lookup loads
// an empty table without failing, and every rule that reads it takes the fail-safe path — every name is its own public
// suffix, nothing is registrable, `getDomainInfo` answers `isPublicSuffix: true` with no registrable domain and an
// empty `listVersion`, no wildcard trusted origin matches, and exact entries still do.
package org.astryx.platform.network

import org.astryx.platform.AstryxTrustedOrigins
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxPublicSuffixAbsentTest {
  /** The table a package without the resource loads (a resource name no package carries). */
  private val none = AstryxPublicSuffix.load("/astryx-no-such-public-suffix.txt")

  @Test
  fun aMissingResourceLoadsAnEmptyTable() {
    assertFalse(AstryxPublicSuffix.hasTable(none))
    assertEquals("", none.version)
    assertTrue(none.rules.isEmpty() && none.wildcards.isEmpty() && none.exceptions.isEmpty())
  }

  @Test
  fun everyNameIsItsOwnPublicSuffix() {
    assertEquals("www.example.com", AstryxPublicSuffix.publicSuffix("www.example.com", none))
    assertTrue(AstryxPublicSuffix.isPublicSuffix("example.com", none))
    assertTrue(AstryxPublicSuffix.isPublicSuffix("co.uk", none))
    assertNull(AstryxPublicSuffix.registrableDomain("www.example.com", none))
    assertNull(AstryxPublicSuffix.registrableDomain("someone.github.io", none))
  }


  @Test
  fun noWildcardTrustedOriginMatches() {
    assertNull(AstryxTrustedOrigins.wildcardDomain("*.example.org", none))
    assertFalse(AstryxTrustedOrigins.originInList("https://a.example.org", listOf("*.example.org"), none))
    assertTrue(AstryxTrustedOrigins.originInList("https://x.example", listOf("https://x.example"), none))
  }
}

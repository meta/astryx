// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of the public suffix lookup (AstryxPublicSuffix) over the package's table (ICANN and private sections;
// the Java resource the app ships), with the list's own test vectors; the cases that read the package's table run only
// when it carries one (AstryxPublicSuffixAbsentTest covers a package without it). The XCTest target runs the same on iOS.
package org.astryx.platform.network

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Test

class AstryxPublicSuffixTest {
  @org.junit.Test
  fun unicodeAndNonHostCharactersAreNoHost() {
    val t = AstryxPublicSuffix.parse(sequenceOf("com", "co.uk"))
    org.junit.Assert.assertNull(AstryxPublicSuffix.publicSuffix("bücher.example", t))
    org.junit.Assert.assertNull(AstryxPublicSuffix.publicSuffix("a@b.com", t))
    org.junit.Assert.assertNull(AstryxPublicSuffix.publicSuffix("b.com:443", t))
    org.junit.Assert.assertTrue(AstryxPublicSuffix.isPublicSuffix("例え.jp", t))
  }

  @Test
  fun noTableFailsSafeEveryNameIsItsOwnPublicSuffix() {
    val none = AstryxPublicSuffix.parse(emptySequence())
    assertEquals("www.example.com", AstryxPublicSuffix.publicSuffix("www.example.com", none))
    assertTrue(AstryxPublicSuffix.isPublicSuffix("example.com", none))
    assertTrue(AstryxPublicSuffix.isPublicSuffix("co.uk", none))
    assertNull(AstryxPublicSuffix.registrableDomain("www.example.com", none))
    // Comments only (an unparsable or truncated file) is no table either.
    val commentsOnly = AstryxPublicSuffix.parse(sequenceOf("// List VERSION: x; COMMIT: y", "// nothing else"))
    assertTrue(AstryxPublicSuffix.isPublicSuffix("example.com", commentsOnly))
    assertEquals("", commentsOnly.version)
  }

  @Test
  fun theBundledTableLoadsWithItsVersion() {
    assumeTrue("the package carries the Public Suffix List", AstryxPublicSuffix.hasTable())
    val table = AstryxPublicSuffix.table()
    assertTrue(table.rules.size > 5000)
    assertTrue(table.version.isNotEmpty())
  }

  @Test
  fun registrableDomainsFollowTheListsAlgorithm() {
    assumeTrue("the package carries the Public Suffix List", AstryxPublicSuffix.hasTable())
    assertEquals("example.com", AstryxPublicSuffix.registrableDomain("www.example.com"))
    assertEquals("example.co.uk", AstryxPublicSuffix.registrableDomain("a.b.example.co.uk"))
    assertNull(AstryxPublicSuffix.registrableDomain("co.uk"))
    assertNull(AstryxPublicSuffix.registrableDomain("com"))
    // Wildcard (*.kawasaki.jp) and its exception (!city.kawasaki.jp).
    assertNull(AstryxPublicSuffix.registrableDomain("test.kawasaki.jp"))
    assertEquals("b.test.kawasaki.jp", AstryxPublicSuffix.registrableDomain("a.b.test.kawasaki.jp"))
    assertEquals("city.kawasaki.jp", AstryxPublicSuffix.registrableDomain("www.city.kawasaki.jp"))
    // An unlisted top-level domain: the implicit `*` rule.
    assertEquals("example.unlistedtld", AstryxPublicSuffix.registrableDomain("www.example.unlistedtld"))
    assertEquals("example.com", AstryxPublicSuffix.registrableDomain("WWW.Example.COM."))
  }

  @Test
  fun publicSuffixesAreRecognised() {
    assumeTrue("the package carries the Public Suffix List", AstryxPublicSuffix.hasTable())
    assertTrue(AstryxPublicSuffix.isPublicSuffix("com"))
    assertTrue(AstryxPublicSuffix.isPublicSuffix("co.uk"))
    assertTrue(AstryxPublicSuffix.isPublicSuffix("anything.kawasaki.jp"))
    assertFalse(AstryxPublicSuffix.isPublicSuffix("city.kawasaki.jp"))
    assertFalse(AstryxPublicSuffix.isPublicSuffix("example.co.uk"))
    assertTrue(AstryxPublicSuffix.isPublicSuffix(""))
    // The private section is in the table (as browsers and the WebView read it): github.io is a public suffix.
    assertTrue(AstryxPublicSuffix.isPublicSuffix("github.io"))
    assertEquals("someone.github.io", AstryxPublicSuffix.registrableDomain("someone.github.io"))
    assertEquals("someone.github.io", AstryxPublicSuffix.registrableDomain("a.someone.github.io"))
  }

  @Test
  fun parseReadsRulesWildcardsExceptionsAndTheVersion() {
    val table = AstryxPublicSuffix.parse(sequenceOf("// List VERSION: v1; COMMIT: c", "com", "*.ck", "!www.ck", ""))
    assertEquals("v1", table.version)
    assertEquals("example.com", AstryxPublicSuffix.registrableDomain("a.example.com", table))
    assertNull(AstryxPublicSuffix.registrableDomain("any.ck", table))
    assertEquals("www.ck", AstryxPublicSuffix.registrableDomain("www.ck", table))
  }
}

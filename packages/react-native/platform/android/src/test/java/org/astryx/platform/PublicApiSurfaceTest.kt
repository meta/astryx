// Copyright (c) Meta Platforms, Inc. and affiliates.

// The module's public Kotlin API, as the sources declare it, equals the committed allow-list api/public-api.txt
// (one line per public declaration, with why it is public). The module compiles in explicit API mode, so every public
// declaration carries the `public` keyword; this test lists those keywords, including in capability source sets the
// current build does not compile, and compares. Growth of the surface is then a reviewed change to the allow-list:
// under the package's 0.x rule a public symbol, once released, keeps working for one minor, with notice, before it can go.
package org.astryx.platform

import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class PublicApiSurfaceTest {
  private val allowList = File(ModuleSources.moduleDir, "api/public-api.txt")

  @Test
  fun everyPublicDeclarationIsInTheAllowListAndNothingElse() {
    val (kotlin, problems) = PublicApiSurface.scan(ModuleSources.kotlinSources(), ModuleSources.moduleDir)
    assertEquals("declarations without an explicit visibility or with a stray `public`:\n" + problems.joinToString("\n"), emptyList<String>(), problems)
    // Java's public top-level types are API too (a consumer app reaches them): in the same list, with their reasons.
    val declared = kotlin + publicJavaTypes().associateWith { "" }
    val committed = PublicApiSurface.readAllowList(allowList)
    if (System.getProperty("astryx.writePublicApi") == "true") {
      PublicApiSurface.writeAllowList(allowList, declared, committed)
      return
    }
    val added = declared.keys - committed.keys
    val removed = committed.keys - declared.keys
    assertTrue(
        buildString {
          appendLine("The module's public API differs from api/public-api.txt.")
          if (added.isNotEmpty()) appendLine("Public in the sources, not in the allow-list (a deliberate addition: list it with why it is public):\n  " + added.sorted().joinToString("\n  "))
          if (removed.isNotEmpty()) appendLine("In the allow-list, no longer public (an API removal: the 0.x rule wants one minor's notice first):\n  " + removed.sorted().joinToString("\n  "))
          appendLine("Regenerate (keeps the reasons): ./gradlew :astryxdesign_react-native:testDebugUnitTest --tests '*PublicApiSurfaceTest*' -PastryxWritePublicApi=true")
        },
        added.isEmpty() && removed.isEmpty())
  }

  /**
   * The `public` top-level types of the module's Java files (`<kind> <qualified name>`, as the allow-list spells them). The
   * scanner reads Kotlin; a Java type is API all the same, so it needs its allow-list line — else it stays package-private
   * (as AstryxReactInternals is).
   */
  private fun publicJavaTypes(): List<String> =
      ModuleSources.javaSources().flatMap { file ->
        val text = file.readText()
        val pkg = Regex("""^package\s+([\w.]+);""", RegexOption.MULTILINE).find(text)?.groupValues?.get(1) ?: return@flatMap emptyList()
        Regex("""^public\s+(?:final\s+|abstract\s+)*(class|interface|enum)\s+(\w+)""", RegexOption.MULTILINE).findAll(text).map { "${if (it.groupValues[1] == "interface") "interface" else "class"} $pkg.${it.groupValues[2]}" }.toList()
      }

  @Test
  fun aPackagePrivateJavaHelperIsNotApiAndThePublicBridgesAreListed() {
    val publicTypes = publicJavaTypes()
    assertTrue("AstryxReactInternals must stay package-private", publicTypes.none { it.endsWith(".AstryxReactInternals") })
    val committed = PublicApiSurface.readAllowList(allowList).keys
    assertEquals("public Java types without an allow-list line:\n" + publicTypes.filter { it !in committed }.joinToString("\n"), emptyList<String>(), publicTypes.filter { it !in committed })
  }

  @Test
  fun everyAllowListLineNamesItsReason() {
    val missing = PublicApiSurface.readAllowList(allowList).filterValues { it.isBlank() }.keys
    assertEquals("allow-list lines without a reason (text after `#`):\n" + missing.joinToString("\n"), emptySet<String>(), missing)
  }

  @Test
  fun theScannerReadsTheShapesThisModuleUses() {
    val source =
        """
        |package org.example
        |
        |@ReactModule(name = "X")
        |public open class Outer(private val a: Int, public val b: Int) : Base(), Iface {
        |  public fun shown(): Int = b
        |  protected fun forSubclasses(): Int = a
        |  internal fun hidden(): Int = a
        |  override fun inherited(): Int = 1
        |  @ReactProp(name = "x")
        |  public fun setX(view: View, value: Int) {
        |    val local = 1
        |  }
        |  public class Nested {
        |    public val n: Int = 1
        |  }
        |  internal companion object {
        |    const val NAME = "X"
        |  }
        |}
        |
        |public data class Pair2(
        |    public val first: String,
        |    public val second: String,
        |)
        |
        |internal object Helper {
        |  fun f(): Int = 1
        |}
        |
        |public fun interface Listener {
        |  public fun on()
        |}
        |
        |public enum class Mode { A, B }
        |
        |public typealias Alias = Int
        |""".trimMargin()
    val (declared, problems) = PublicApiSurface.scanText("Example.kt", source)
    assertEquals(emptyList<String>(), problems)
    assertEquals(
        listOf(
            "class org.example.Outer",
            "class org.example.Outer.Nested",
            "class org.example.Pair2",
            "enum org.example.Mode",
            "fun org.example.Listener.on",
            "fun org.example.Outer.setX",
            "fun org.example.Outer.shown",
            "interface org.example.Listener",
            "protected fun org.example.Outer.forSubclasses",
            "typealias org.example.Alias",
            "val org.example.Outer.Nested.n",
            "val org.example.Outer.b",
            "val org.example.Pair2.first",
            "val org.example.Pair2.second",
        ),
        declared.sorted())
    // A top-level declaration without a modifier is public by Kotlin's default: the scanner reports it.
    val (_, missing) = PublicApiSurface.scanText("Bad.kt", "package p\n\nclass Implicit\n\npublic class Ok {\n  fun member(): Int = 1\n}\n")
    assertEquals(2, missing.size)
    assertTrue(missing[0], missing[0].contains("Implicit"))
    assertTrue(missing[1], missing[1].contains("member"))
  }
}

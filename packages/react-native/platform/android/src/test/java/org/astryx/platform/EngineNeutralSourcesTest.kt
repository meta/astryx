// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform

import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The engine-neutral Android sources (engine-neutral.txt) compile without React Native: none imports or names a React
 * Native type, and every Astryx class one reaches (an import, or a top-level type of its own package) is listed too or is
 * the generated seam. React Native's view managers wrap them in their own files and set the hooks they read.
 */
class EngineNeutralSourcesTest {
  private val listFile = File(ModuleSources.moduleDir, "engine-neutral.txt")

  private val listed: List<File> by lazy {
    listFile.readLines().map { it.trim() }.filter { it.isNotEmpty() && !it.startsWith("#") }.map { File(ModuleSources.moduleDir, it) }
  }

  private val seamDir = File(ModuleSources.moduleDir, "src/main/java/org/astryx/platform/seam")

  private fun packageOf(text: String): String = Regex("""(?m)^package\s+([\w.]+)""").find(text)?.groupValues?.get(1) ?: ""

  /** Top-level classes, objects, interfaces, functions and properties a file declares (by simple name). */
  private fun topLevelNames(text: String): Set<String> =
      Regex("""(?m)^(?:public |internal |private )?(?:(?:data|sealed|abstract|open|enum|annotation|fun|value) )*(?:class|object|interface|fun|val|var|typealias)\s+(?:<[^>]*>\s*)?(?:[\w.]+\.)?(\w+)""")
          .findAll(text).map { it.groupValues[1] }.toSet()

  /** The code with comments and string contents blanked, so a name in prose is not a reference. */
  private fun code(text: String): String =
      text.replace(Regex("""/\*.*?\*/""", RegexOption.DOT_MATCHES_ALL), " ").replace(Regex("""//[^\n]*"""), "").replace(Regex(""""(?:[^"\\\n]|\\.)*""""), "\"\"")

  @Test
  fun theListNamesExistingKotlinSources() {
    assertTrue("engine-neutral.txt lists nothing", listed.isNotEmpty())
    for (file in listed) assertTrue("engine-neutral.txt lists a missing file: $file", file.isFile && file.extension == "kt")
  }

  @Test
  fun noListedSourceImportsOrNamesReactNative() {
    val react = Regex("""\b(?:com\.facebook\.react|com\.facebook\.soloader|com\.facebook\.jni)\b|\b(?:ReactContext|ThemedReactContext|ReactApplicationContext|ReactViewGroup|UIManagerHelper|WritableMap|ReadableMap|ReadableArray|PixelUtil|UiThreadUtil)\b""")
    val problems = listed.flatMap { file -> react.findAll(code(file.readText())).map { "${file.relativeTo(ModuleSources.moduleDir)}: ${it.value}" }.toList() }
    assertEquals("engine-neutral sources reach React Native:\n" + problems.joinToString("\n"), emptyList<String>(), problems)
  }

  @Test
  fun everyAstryxClassAListedSourceReachesIsListedOrSeam() {
    val sources = ModuleSources.kotlinSources()
    val allowed = (listed + (seamDir.listFiles()?.filter { it.extension == "kt" } ?: emptyList())).map { it.canonicalPath }.toSet()
    // Every Astryx top-level declaration by package and simple name, and the files that declare it.
    val declared = HashMap<Pair<String, String>, MutableList<File>>()
    for (file in sources) {
      val text = file.readText()
      val pkg = packageOf(text)
      for (name in topLevelNames(text)) declared.getOrPut(pkg to name) { mutableListOf() }.add(file)
    }
    val problems = mutableListOf<String>()
    for (file in listed) {
      val text = file.readText()
      val pkg = packageOf(text)
      // Import lines name other packages' types (a seam interface can share a module class's simple name); a name after a
      // dot is a member (`LogRedaction.result`), not this package's top-level declaration.
      val body = code(text).replace(Regex("""(?m)^import\s[^\n]*"""), "")
      // Imports of Astryx classes.
      for (match in Regex("""(?m)^import\s+(org\.astryx\.platform[\w.]*)\.(\w+)(?:\s+as\s+\w+)?""").findAll(text)) {
        val owners = declared[match.groupValues[1] to match.groupValues[2]] ?: continue
        if (owners.none { it.canonicalPath in allowed }) problems += "${file.name} imports ${match.groupValues[1]}.${match.groupValues[2]} (${owners.joinToString { it.name }})"
      }
      // Same-package references (no import needed): a top-level name another file of the package declares.
      val own = topLevelNames(text)
      for ((key, owners) in declared) {
        if (key.first != pkg || key.second in own || owners.any { it.canonicalPath in allowed }) continue
        if (Regex("""(?<![\w.])${Regex.escape(key.second)}\b""").containsMatchIn(body)) problems += "${file.name} uses ${key.second} (${owners.joinToString { it.name }}), which is not engine-neutral"
      }
    }
    assertEquals("engine-neutral sources reach Astryx classes that are not listed:\n" + problems.joinToString("\n"), emptyList<String>(), problems)
  }

  @Test
  fun reactNativesWrappersSetTheHooksTheViewsRead() {
    fun source(path: String) = File(ModuleSources.moduleDir, path).readText()
    val icon = source("src/main/java/org/astryx/platform/icons/AstryxIconViewManager.kt")
    assertTrue("the icon manager sets the view's source rule", Regex("""view\.mayLoadSource\s*=""").containsMatchIn(icon))
    assertTrue("React Native's package installs its HTTP client for remote icon masks", source("src/main/java/org/astryx/platform/AstryxPlatformPackage.kt").contains("ReactIconSources.install()"))
    assertTrue("the vector manager installs the event sink", source("src/main/java/org/astryx/platform/vector/AstryxVectorViewManager.kt").contains("eventSink = ReactVectorEvents(it)"))
    val pdf = source("src/pdf/java/org/astryx/platform/pdf/AstryxPdfViewManager.kt")
    assertTrue("the PDF manager installs the event sink", pdf.contains("eventSink = ReactPdfEvents(view)"))
    assertTrue("the PDF manager sets the runtime's file rule", Regex("""view\.mayOpen\s*=""").containsMatchIn(pdf))
    assertTrue("the PDF manager passes the accessibility label", pdf.contains("view.documentLabel = accessibilityLabel"))
  }
}

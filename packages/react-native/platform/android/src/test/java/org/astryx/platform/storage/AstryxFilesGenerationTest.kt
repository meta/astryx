// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of the cache clear generation (AstryxFilesGeneration.kt): a commit before a clear lands (the clear then
// removes it), a commit after a clear is refused and its temporary file deleted, namespaces count apart, the temporary
// file is hidden and in the cache folder, and a commit replaces a file of the same name. The iOS twin is
// ios/Tests/AstryxFilesCacheTests.mm.
package org.astryx.platform.storage

import java.nio.file.Files
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxFilesGenerationTest {
  private fun folder() = Files.createTempDirectory("astryx-files-generation").toFile()

  @Test
  fun aCommitWithTheStartGenerationLands() {
    val directory = folder()
    val namespace = "test-lands-${System.nanoTime()}"
    val start = AstryxFilesGeneration.current(namespace)
    val temporary = AstryxFilesGeneration.temporaryFile(directory, "page-snapshot-a.png")
    temporary.writeText("picture")
    val destination = java.io.File(directory, "page-snapshot-a.png")
    assertTrue(AstryxFilesGeneration.commitIf(namespace, start, temporary, destination))
    assertEquals("picture", destination.readText())
    assertFalse(temporary.exists())
  }

  @Test
  fun aClearDuringTheJobDropsTheResult() {
    val directory = folder()
    val namespace = "test-cleared-${System.nanoTime()}"
    val start = AstryxFilesGeneration.current(namespace)
    val temporary = AstryxFilesGeneration.temporaryFile(directory, "page-snapshot-b.png")
    temporary.writeText("picture")
    AstryxFilesGeneration.bump(namespace)
    val destination = java.io.File(directory, "page-snapshot-b.png")
    assertFalse(AstryxFilesGeneration.commitIf(namespace, start, temporary, destination))
    assertFalse(destination.exists())
    assertFalse(temporary.exists())
    assertEquals(start + 1, AstryxFilesGeneration.current(namespace))
  }

  @Test
  fun namespacesCountApart() {
    val a = "test-a-${System.nanoTime()}"
    val b = "test-b-${System.nanoTime()}"
    val startB = AstryxFilesGeneration.current(b)
    AstryxFilesGeneration.bump(a)
    assertEquals(startB, AstryxFilesGeneration.current(b))
    val directory = folder()
    val temporary = AstryxFilesGeneration.temporaryFile(directory, "x.png").apply { writeText("x") }
    assertTrue(AstryxFilesGeneration.commitIf(b, startB, temporary, java.io.File(directory, "x.png")))
  }

  @Test
  fun theTemporaryFileIsHiddenInTheFolderAndACommitReplaces() {
    val directory = java.io.File(folder(), "nested-not-yet-there")
    val temporary = AstryxFilesGeneration.temporaryFile(directory, "page-snapshot-c.png")
    assertTrue(directory.isDirectory)
    assertEquals(directory, temporary.parentFile)
    assertTrue(temporary.name.startsWith(".page-snapshot-c.png.tmp-"))
    val destination = java.io.File(directory, "page-snapshot-c.png").apply { writeText("old") }
    temporary.writeText("new")
    val namespace = "test-replace-${System.nanoTime()}"
    assertTrue(AstryxFilesGeneration.commitIf(namespace, AstryxFilesGeneration.current(namespace), temporary, destination))
    assertEquals("new", destination.readText())
  }
}

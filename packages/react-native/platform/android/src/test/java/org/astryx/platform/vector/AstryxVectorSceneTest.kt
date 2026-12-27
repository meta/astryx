// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform.vector

import java.io.File
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxVectorSceneTest {
  @Test
  fun readsAScene() {
    val json = """{"version":1,"viewBox":[0,0,10,20],"fit":"none","alignX":0,"alignY":1,"future":{"x":1},"shapes":[
      {"path":[0,0,0,1,10,10,4],"fill":"#ff000080","fillRule":"evenodd","opacity":0.5,"transform":[1,0,0,1,2,3],"unknown":true},
      {"path":[0,0,0,1,5,5],"stroke":{"type":"linear","x1":0,"y1":0,"x2":1,"y2":0,"units":"box","bbox":[0,0,5,5],"stops":[{"offset":1,"color":"#0000ffff"},{"offset":0,"color":"#00000000"}]},"strokeWidth":2,"strokeCap":"round","strokeJoin":"bevel","dash":[3],"nonScalingStroke":true}
    ]}"""
    val scene = AstryxVectorScene.parse(json)!!
    assertArrayEquals(floatArrayOf(0f, 0f, 10f, 20f), scene.box, 0f)
    assertEquals("none", scene.fit)
    val a = scene.shapes[0] as AstryxVectorScene.Shape
    assertEquals(AstryxVectorScene.Paint.Solid(0x80ff0000.toInt()), a.fill)
    assertTrue(a.evenOdd)
    assertArrayEquals(floatArrayOf(1f, 0f, 0f, 1f, 2f, 3f), a.transform, 0f)
    val b = scene.shapes[1] as AstryxVectorScene.Shape
    val g = b.stroke as AstryxVectorScene.Paint.Linear
    assertEquals(listOf(0f, 1f), g.stops.map { it.offset })
    assertArrayEquals(floatArrayOf(0f, 0f, 5f, 5f), g.box, 0f)
    assertArrayEquals(floatArrayOf(3f, 3f), b.dash, 0f)
    assertTrue(b.nonScaling)
  }

  @Test
  fun readsGroupsWithMasks() {
    val g = AstryxVectorScene.parse("""{"version":2,"viewBox":null,"shapes":[{"type":"group","opacity":0.5,"clip":{"path":[0,0,0,1,1,1],"fillRule":"evenodd"},"mask":{"mode":"luminance","children":[{"path":[0,0],"fill":"#ff0000ff"}]},"children":[{"path":[0,0,0,1,1,1],"stroke":"#000000ff"}]}]}""")!!.shapes[0] as AstryxVectorScene.Group
    assertEquals(0.5f, g.opacity, 0f)
    assertTrue(g.clipEvenOdd)
    assertTrue(g.luminance)
    // The mask's colors are read as written: luminance is taken per pixel when drawing, not per color.
    assertEquals(AstryxVectorScene.Paint.Solid(0xffff0000.toInt()), (g.mask!![0] as AstryxVectorScene.Shape).fill)
  }

  @Test
  fun placesTheBoxLikePreserveAspectRatio() {
    val meet = AstryxVectorScene.parse("""{"version":1,"viewBox":[0,0,10,10],"fit":"meet","alignX":0.5,"alignY":0.5,"shapes":[]}""")!!
    assertArrayEquals(floatArrayOf(2f, 2f, 10f, 0f), AstryxVectorScene.boxTransform(meet, 40f, 20f), 1e-6f)
    val slice = AstryxVectorScene.parse("""{"version":1,"viewBox":[0,0,10,10],"fit":"slice","alignX":0,"alignY":0,"shapes":[]}""")!!
    assertArrayEquals(floatArrayOf(4f, 4f, 0f, 0f), AstryxVectorScene.boxTransform(slice, 40f, 20f), 1e-6f)
  }

  @Test
  fun neverThrowsOnHostileInput() {
    assertNull(AstryxVectorScene.parse("[".repeat(100_000)))
    assertNull(AstryxVectorScene.parse("{\"version\":1,\"shapes\":[" + "{\"type\":\"group\",\"children\":[".repeat(5000)))
    assertNull(AstryxVectorScene.parse("\"\\u12"))
  }

  /** The shared cases (src/vector/conformance.json) every reader runs. */
  @Test
  fun conformance() {
    val file = listOf("../src/vector/conformance.json", "src/vector/conformance.json").map(::File).first { it.exists() }
    val cases = file.readLines().filter { it.trimStart().startsWith("{\"name\": ") }
    assertTrue("cases found", cases.size >= 20)
    for (line in cases) {
      val name = literal(line, "\"name\": ")
      val json = literal(line, "\"json\": ")
      val expect = line.substring(line.indexOf("\"expect\": "))
      val result = AstryxVectorScene.read(json)
      val error = Regex("\"error\": \"([^\"]+)\"").find(expect)?.groupValues?.get(1)
      if (error != null) {
        assertTrue("$name: expected $error", result is AstryxVectorScene.Result.Error && result.reason == error)
      } else {
        assertTrue("$name: expected a scene", result is AstryxVectorScene.Result.Ok)
        val scene = (result as AstryxVectorScene.Result.Ok).scene
        val counts = intArrayOf(0, 0)
        count(scene.shapes, counts)
        assertEquals("$name: leaves", Regex("\"leaves\": (\\d+)").find(expect)!!.groupValues[1].toInt(), counts[0])
        assertEquals("$name: paints", Regex("\"paints\": (\\d+)").find(expect)!!.groupValues[1].toInt(), counts[1])
        assertEquals("$name: fit", Regex("\"fit\": \"([^\"]+)\"").find(expect)!!.groupValues[1], scene.fit)
      }
    }
  }

  private fun count(nodes: List<AstryxVectorScene.Node>, acc: IntArray) {
    for (n in nodes) {
      when (n) {
        is AstryxVectorScene.Group -> count(n.children, acc)
        is AstryxVectorScene.Shape -> {
          acc[0]++
          if (AstryxVectorScene.paints(n.fill, null)) acc[1]++
          if (n.width > 0f && AstryxVectorScene.paints(n.stroke, null)) acc[1]++
        }
      }
    }
  }

  /** The text of the JSON string literal after `key` (scanned, not matched: some literals are 20 000 characters). */
  private fun literal(line: String, key: String): String {
    var i = line.indexOf(key) + key.length + 1
    val out = StringBuilder()
    while (line[i] != '"') {
      if (line[i] == '\\') {
        i++
        out.append(if (line[i] == 'n') '\n' else line[i])
      } else {
        out.append(line[i])
      }
      i++
    }
    return out.toString()
  }
}

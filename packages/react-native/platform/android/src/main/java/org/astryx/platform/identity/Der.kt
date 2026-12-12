// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Just enough DER for a PKCS #10 request with an EC key (the iOS side is
// ios/identity/AstryxDER.mm; both build the same bytes from the same inputs).
package org.astryx.platform.identity

import java.io.ByteArrayOutputStream
import java.net.InetAddress

internal object Der {
  fun tlv(tag: Int, content: ByteArray): ByteArray {
    val out = ByteArrayOutputStream()
    out.write(tag)
    val n = content.size
    if (n < 0x80) {
      out.write(n)
    } else {
      val bytes = ArrayList<Int>()
      var rest = n
      while (rest > 0) {
        bytes.add(rest and 0xFF)
        rest = rest ushr 8
      }
      out.write(0x80 or bytes.size)
      bytes.asReversed().forEach { out.write(it) }
    }
    out.write(content)
    return out.toByteArray()
  }

  private fun join(items: List<ByteArray>): ByteArray = ByteArrayOutputStream().apply { items.forEach { write(it) } }.toByteArray()

  fun seq(vararg items: ByteArray): ByteArray = tlv(0x30, join(items.toList()))

  fun seq(items: List<ByteArray>): ByteArray = tlv(0x30, join(items))

  fun set(items: List<ByteArray>): ByteArray {
    val sorted = items.sortedWith { a, b ->
      val n = minOf(a.size, b.size)
      var c = 0
      for (i in 0 until n) {
        c = (a[i].toInt() and 0xFF) - (b[i].toInt() and 0xFF)
        if (c != 0) break
      }
      if (c != 0) c else a.size - b.size
    }
    return tlv(0x31, join(sorted))
  }

  fun oid(dotted: String): ByteArray? {
    val parts = dotted.split('.')
    if (parts.size < 2 || parts.any { it.isEmpty() || it.length > 18 || !it.all(Char::isDigit) }) return null
    val arcs = parts.map { it.toLong() }
    if (arcs[0] > 2 || (arcs[0] < 2 && arcs[1] > 39)) return null
    val out = ByteArrayOutputStream()
    (listOf(arcs[0] * 40 + arcs[1]) + arcs.drop(2)).forEach { value ->
      val chunk = ArrayList<Int>()
      var v = value
      do {
        chunk.add((v and 0x7F).toInt())
        v = v ushr 7
      } while (v > 0)
      for (i in chunk.indices.reversed()) out.write(chunk[i] or (if (i > 0) 0x80 else 0))
    }
    return tlv(0x06, out.toByteArray())
  }

  private val NAMES =
      mapOf(
          "CN" to "2.5.4.3", "SERIALNUMBER" to "2.5.4.5", "C" to "2.5.4.6", "L" to "2.5.4.7", "ST" to "2.5.4.8",
          "O" to "2.5.4.10", "OU" to "2.5.4.11", "UID" to "0.9.2342.19200300.100.1.1",
          "DC" to "0.9.2342.19200300.100.1.25", "EMAILADDRESS" to "1.2.840.113549.1.9.1")

  fun nameOid(type: String): String? = NAMES[type.uppercase()] ?: type.takeIf { oid(it) != null }

  private fun ascii(value: String): Boolean = value.all { it.code < 128 }

  private val PRINTABLE = (('A'..'Z') + ('a'..'z') + ('0'..'9')).toSet() + " '()+,-./:=?".toSet()

  /** A Name from `(type, value)` pairs, or an error message. */
  fun name(fields: List<Pair<String, String>>): Result<ByteArray> {
    if (fields.isEmpty()) return Result.failure(IllegalArgumentException("The subject needs at least one field"))
    val rdns =
        fields.map { (type, value) ->
          val id = nameOid(type)
          if (id == null || value.isEmpty() || value.length > 256) return Result.failure(IllegalArgumentException("Unsupported or empty subject field $type"))
          val encoded =
              when (id) {
                "2.5.4.6" -> {
                  if (value.length != 2 || !value.all { it in PRINTABLE }) return Result.failure(IllegalArgumentException("C is a two-letter country code"))
                  tlv(0x13, value.toByteArray(Charsets.US_ASCII))
                }
                "1.2.840.113549.1.9.1", "0.9.2342.19200300.100.1.25" -> {
                  if (!ascii(value)) return Result.failure(IllegalArgumentException("$type must be ASCII"))
                  tlv(0x16, value.toByteArray(Charsets.US_ASCII))
                }
                else -> tlv(0x0C, value.toByteArray(Charsets.UTF_8))
              }
          set(listOf(seq(oid(id)!!, encoded)))
        }
    return Result.success(seq(rdns))
  }

  fun generalNames(names: List<Pair<String, String>>): Result<ByteArray> {
    val items =
        names.map { (rawType, value) ->
          val type = rawType.lowercase()
          if (value.isEmpty() || value.length > 1024) return Result.failure(IllegalArgumentException("An empty or oversized alternative name"))
          when (type) {
            "upn" -> tlv(0xA0, oid("1.3.6.1.4.1.311.20.2.3")!! + tlv(0xA0, tlv(0x0C, value.toByteArray(Charsets.UTF_8))))
            "ip" -> {
              val literal = value.all { it.isDigit() || it == '.' } || value.contains(':')
              val address = if (literal) runCatching { InetAddress.getByName(value) }.getOrNull() else null
              address ?: return Result.failure(IllegalArgumentException("Not an IP address: $value"))
              tlv(0x87, address.address)
            }
            "email", "dns", "uri" -> {
              if (!ascii(value)) return Result.failure(IllegalArgumentException("$type names are ASCII"))
              tlv(when (type) { "email" -> 0x81; "dns" -> 0x82; else -> 0x86 }, value.toByteArray(Charsets.US_ASCII))
            }
            else -> return Result.failure(IllegalArgumentException("Unsupported alternative name $rawType"))
          }
        }
    return Result.success(seq(items))
  }

  fun requestInfo(name: ByteArray, publicKeyInfo: ByteArray, generalNames: ByteArray?): ByteArray {
    val version = tlv(0x02, byteArrayOf(0))
    val attributes =
        if (generalNames != null && generalNames.size > 2) {
          val extension = seq(oid("2.5.29.17")!!, tlv(0x04, generalNames))
          tlv(0xA0, seq(oid("1.2.840.113549.1.9.14")!!, set(listOf(seq(extension)))))
        } else {
          tlv(0xA0, ByteArray(0))
        }
    return seq(version, name, publicKeyInfo, attributes)
  }

  fun signedRequest(info: ByteArray, signature: ByteArray): ByteArray =
      seq(info, seq(oid("1.2.840.10045.4.3.2")!!), tlv(0x03, byteArrayOf(0) + signature))

  fun pem(der: ByteArray, label: String): String {
    val base64 = android.util.Base64.encodeToString(der, android.util.Base64.NO_WRAP).chunked(64).joinToString("\n")
    return "-----BEGIN $label-----\n$base64\n-----END $label-----\n"
  }
}

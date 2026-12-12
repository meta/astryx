// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxAudio version 4's peak levels (iOS twin: ios/media/AstryxAudioLevels.mm).
//
// - The source is local (`file://`, `content://`, the app's `android.resource://` raw resource or `asset:///` file):
//   MediaExtractor picks its first audio track and MediaCodec decodes it to linear PCM (16-bit, or float where the
//   decoder says so), buffer by buffer; each frame is reduced to its loudest channel's |sample| (a mean would cancel out-of-phase stereo) and every `perSamples`
//   frames give one level, the peak |sample| clamped to 0–1; the frames left at the end give one last level.
// - No size cap of any kind: nothing but the levels is kept (memory in proportion to the output); each codec buffer is
//   reduced in place and handed back.
// - Chunks: with `chunkLevels` > 0, `chunk` gets the levels read so far every `chunkLevels` levels or every 250 ms,
//   with the fraction read (-1 when the duration is unknown); the result then carries only the levels not yet sent.
//   `cancel` stops the read at the next buffer.
// - Runs on the calling thread: AstryxAudioModule runs it on its own executor, never the main thread.
// - Version 5: the source may instead be in-memory bytes (the slices `appendLevelsBytes` staged):
//   MediaExtractor reads them through a MediaDataSource over the slices (ByteSlicesDataSource), so nothing is written to
//   a file; MediaExtractor sniffs the container itself. The slices are held only as long as the reader.
package org.astryx.platform.media

import android.content.Context
import android.media.AudioFormat
import android.media.MediaCodec
import android.media.MediaDataSource
import android.media.MediaExtractor
import android.media.MediaFormat
import android.net.Uri
import android.os.SystemClock
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.math.abs
import kotlin.math.min

/** A growable list of floats (no boxing): the levels. */
internal class FloatList(capacity: Int = 1024) {
  private var data = FloatArray(capacity.coerceAtLeast(1))
  var size = 0
    private set

  fun add(value: Float) {
    if (size == data.size) data = data.copyOf(data.size * 2)
    data[size++] = value
  }

  fun toArray(): FloatArray = data.copyOf(size)

  fun clear() {
    size = 0
  }

  operator fun get(index: Int): Float = data[index]
}

/** The reduction alone: interleaved frames in, one level per `perSamples` frames out (each frame: its loudest channel). */
internal class PeakReducer(perSamples: Int) {
  private val perSamples = perSamples.coerceAtLeast(1)
  private var counted = 0
  private var peak = 0f

  /** One frame's level: its loudest channel's magnitude (non-finite samples read 0). */
  private fun addFrameLevel(loudest: Float, into: FloatList) {
    if (loudest > peak) peak = loudest
    if (++counted == perSamples) {
      into.add(min(peak, 1f))
      peak = 0f
      counted = 0
    }
  }

  /** 16-bit little-endian PCM, `channels` interleaved, from `buffer`'s position to its limit. */
  fun addPcm16(buffer: ByteBuffer, channels: Int, into: FloatList) {
    if (channels <= 0) return
    val shorts = buffer.order(ByteOrder.LITTLE_ENDIAN).asShortBuffer()
    val frames = shorts.remaining() / channels
    for (frame in 0 until frames) {
      var loudest = 0f
      for (channel in 0 until channels) loudest = maxOf(loudest, magnitude(shorts.get() / 32768f))
      addFrameLevel(loudest, into)
    }
  }

  /** 32-bit float PCM, `channels` interleaved, from `buffer`'s position to its limit. */
  fun addFloat(buffer: ByteBuffer, channels: Int, into: FloatList) {
    if (channels <= 0) return
    val floats = buffer.order(ByteOrder.nativeOrder()).asFloatBuffer()
    val frames = floats.remaining() / channels
    for (frame in 0 until frames) {
      var loudest = 0f
      for (channel in 0 until channels) loudest = maxOf(loudest, magnitude(floats.get()))
      addFrameLevel(loudest, into)
    }
  }

  /** Plain float frames (tests). */
  fun addFrames(samples: FloatArray, channels: Int, into: FloatList) {
    if (channels <= 0) return
    for (frame in 0 until samples.size / channels) {
      var loudest = 0f
      for (channel in 0 until channels) loudest = maxOf(loudest, magnitude(samples[frame * channels + channel]))
      addFrameLevel(loudest, into)
    }
  }

  private fun magnitude(sample: Float): Float = abs(sample).let { if (it.isFinite()) it else 0f }

  /** The partial last window's level, if any frames are left. */
  fun finish(into: FloatList) {
    if (counted == 0) return
    into.add(min(peak, 1f))
    peak = 0f
    counted = 0
  }
}

/**
 * A MediaDataSource over byte slices in order (version 5's in-memory source): random reads across slice borders, no
 * copy of the whole, nothing on disk. `close` lets go of the slices.
 */
internal class ByteSlicesDataSource(slices: List<ByteArray>) : MediaDataSource() {
  @Volatile private var slices: List<ByteArray> = slices
  private val starts: LongArray = LongArray(slices.size).also { starts -> slices.indices.fold(0L) { at, i -> starts[i] = at; at + slices[i].size } }
  private val total: Long = slices.fold(0L) { sum, slice -> sum + slice.size }

  override fun getSize(): Long = total

  override fun readAt(position: Long, buffer: ByteArray, offset: Int, size: Int): Int {
    val parts = slices
    if (position < 0 || position >= total || parts.isEmpty()) return -1
    if (size <= 0) return 0
    var index = starts.binarySearch(position).let { if (it >= 0) it else -it - 2 }
    var at = position
    var written = 0
    while (written < size && index < parts.size) {
      val slice = parts[index]
      val within = (at - starts[index]).toInt()
      if (within in slice.indices) {
        val take = min(size - written, slice.size - within)
        System.arraycopy(slice, within, buffer, offset + written, take)
        written += take
        at += take
      }
      index += 1
    }
    return written
  }

  override fun close() {
    slices = emptyList()
  }
}

/** A read's answer: `reason` empty on success, else `bad-source`, `no-audio`, `decode` or `cancelled`. */
internal class AudioLevelsResult(
    val reason: String,
    val message: String = "",
    /** The levels not already delivered through `chunk` (all of them without chunks). */
    val levels: FloatArray = FloatArray(0),
    /** Every level the read produced (chunks included). */
    val count: Int = 0,
    val sampleRate: Int = 0,
)

internal class AudioLevelsReader(
    private val context: Context,
    private val uri: Uri?,
    private val perSamples: Int,
    private val chunkLevels: Int,
    /** Version 5: read these in-memory bytes instead of `uri`. */
    private var slices: List<ByteArray>? = null,
) {
  private val cancelled = AtomicBoolean(false)

  fun cancel() {
    cancelled.set(true)
  }

  private fun open(extractor: MediaExtractor) {
    val bytes = slices
    if (bytes != null) {
      if (bytes.all { it.isEmpty() }) throw IllegalArgumentException("No bytes")
      extractor.setDataSource(ByteSlicesDataSource(bytes))
      return
    }
    if (uri == null) throw IllegalArgumentException("No source")
    if (uri.scheme == "asset") {
      context.assets.openFd(uri.path?.trimStart('/') ?: "").use { fd -> extractor.setDataSource(fd.fileDescriptor, fd.startOffset, fd.length) }
    } else {
      extractor.setDataSource(context, uri, null)
    }
  }

  fun read(chunk: ((FloatArray, Double) -> Unit)?): AudioLevelsResult {
    val extractor = MediaExtractor()
    var codec: MediaCodec? = null
    try {
      try {
        open(extractor)
      } catch (error: Exception) {
        return AudioLevelsResult("bad-source", error.message ?: "The source cannot be opened")
      }
      val track = (0 until extractor.trackCount).firstOrNull { extractor.getTrackFormat(it).getString(MediaFormat.KEY_MIME)?.startsWith("audio/") == true }
          ?: return AudioLevelsResult("no-audio", "The source has no audio track")
      extractor.selectTrack(track)
      val input = extractor.getTrackFormat(track)
      val mime = input.getString(MediaFormat.KEY_MIME) ?: return AudioLevelsResult("no-audio", "The track has no type")
      val durationUs = if (input.containsKey(MediaFormat.KEY_DURATION)) input.getLong(MediaFormat.KEY_DURATION) else -1L
      codec =
          try {
            MediaCodec.createDecoderByType(mime).also {
              it.configure(input, null, null, 0)
              it.start()
            }
          } catch (error: Exception) {
            return AudioLevelsResult("decode", error.message ?: "No decoder for $mime")
          }
      var channels = if (input.containsKey(MediaFormat.KEY_CHANNEL_COUNT)) input.getInteger(MediaFormat.KEY_CHANNEL_COUNT) else 1
      var sampleRate = if (input.containsKey(MediaFormat.KEY_SAMPLE_RATE)) input.getInteger(MediaFormat.KEY_SAMPLE_RATE) else 0
      var encoding = AudioFormat.ENCODING_PCM_16BIT
      val reducer = PeakReducer(perSamples)
      val pending = FloatList()
      var count = 0
      var readUs = 0L
      var lastFlush = SystemClock.elapsedRealtime()
      val info = MediaCodec.BufferInfo()
      var inputDone = false
      var outputDone = false
      fun flush() {
        if (pending.size == 0 || chunk == null) return
        count += pending.size
        chunk(pending.toArray(), if (durationUs > 0) min(1.0, readUs.toDouble() / durationUs) else -1.0)
        pending.clear()
        lastFlush = SystemClock.elapsedRealtime()
      }
      while (!outputDone) {
        if (cancelled.get()) return AudioLevelsResult("cancelled")
        if (!inputDone) {
          val index = codec.dequeueInputBuffer(TIMEOUT_US)
          if (index >= 0) {
            val buffer = codec.getInputBuffer(index)!!
            val size = extractor.readSampleData(buffer, 0)
            if (size < 0) {
              codec.queueInputBuffer(index, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
              inputDone = true
            } else {
              codec.queueInputBuffer(index, 0, size, extractor.sampleTime.coerceAtLeast(0), 0)
              extractor.advance()
            }
          }
        }
        val index = codec.dequeueOutputBuffer(info, TIMEOUT_US)
        when {
          index == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> {
            val format = codec.outputFormat
            if (format.containsKey(MediaFormat.KEY_CHANNEL_COUNT)) channels = format.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
            if (format.containsKey(MediaFormat.KEY_SAMPLE_RATE)) sampleRate = format.getInteger(MediaFormat.KEY_SAMPLE_RATE)
            if (format.containsKey(MediaFormat.KEY_PCM_ENCODING)) encoding = format.getInteger(MediaFormat.KEY_PCM_ENCODING)
          }
          index >= 0 -> {
            if (info.size > 0) {
              val buffer = codec.getOutputBuffer(index)!!
              buffer.position(info.offset)
              buffer.limit(info.offset + info.size)
              val slice = buffer.slice()
              when (encoding) {
                AudioFormat.ENCODING_PCM_FLOAT -> reducer.addFloat(slice, channels, pending)
                AudioFormat.ENCODING_PCM_16BIT -> reducer.addPcm16(slice, channels, pending)
                else -> return AudioLevelsResult("decode", "Unsupported PCM encoding $encoding")
              }
              readUs = info.presentationTimeUs
            }
            codec.releaseOutputBuffer(index, false)
            if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) outputDone = true
          }
        }
        if (chunk != null && chunkLevels > 0 && (pending.size >= chunkLevels || SystemClock.elapsedRealtime() - lastFlush >= 250)) flush()
      }
      if (cancelled.get()) return AudioLevelsResult("cancelled")
      reducer.finish(pending)
      return AudioLevelsResult("", levels = pending.toArray(), count = count + pending.size, sampleRate = sampleRate)
    } catch (error: Exception) {
      return AudioLevelsResult("decode", error.message ?: error.javaClass.simpleName)
    } finally {
      try {
        codec?.stop()
      } catch (_: Exception) {}
      codec?.release()
      extractor.release()
      // The bytes go as soon as the read ends (the extractor closed its data source above).
      slices = slices?.let { emptyList() }
    }
  }

  private companion object {
    const val TIMEOUT_US = 10_000L
  }
}

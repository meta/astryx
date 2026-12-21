// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The audio TurboModule behind the library's media seam (spec
// src/specs/NativeAstryxAudio.ts, JavaScript engine src/media/audio.ts).
//
// - One Media3 ExoPlayer per player id, all on the main looper. State reaches JavaScript through the `onState` event on
//   every change and every 250 ms while any player plays.
// - Audio focus and "becoming noisy" (headphones unplugged) are ExoPlayer's own (`handleAudioFocus`,
//   `setHandleAudioBecomingNoisy`): a focus loss reports `reason: interruption` (a transient loss resumes on regain), a
//   noisy route `reason: route`.
// - Video (version 2, `video`): AstryxVideoView renders the player by id (`playerFor`); opening picture in picture
//   (its own activity) pauses the app's activity, which does not pause the video player it shows.
// - Background: the `nowPlaying` player that last started is handed to AstryxAudioService (a MediaSessionService): the
//   media notification, lock-screen and headphone controls, and a foreground service while it plays, so it keeps going
//   with the screen off or the app in the background. A player opened without `background` pauses when the activity
//   pauses (`reason: background`). The service is only ever started when the host declared what it needs
//   (BackgroundPlayback: the component plus the app's FOREGROUND_SERVICE and, on API 34+,
//   FOREGROUND_SERVICE_MEDIA_PLAYBACK permissions); otherwise `isBackgroundAvailable()` is false and the player plays
//   inline only — never a startForeground the framework refuses (BackgroundPlayback.kt).
// - Runtimes: one module instance serves each runtime (the app's, and each project an embedder runs), but the players'
//   table AstryxVideoView reads is one per process (PlayerTable), keyed by id and owning module: an id another live
//   runtime holds is refused `busy`, never shadowed, and a runtime's close or invalidation removes only its own players —
//   so a namespaced runtime can neither re-point the app's video view nor blank it (iOS:
//   AstryxAudioRegistry). The media session's player order is NowPlayingCandidates (AstryxAudioService).
// - Volume, mute and loop (version 3): the asked volume (0–1, held inside) and mute are kept on the entry
//   and the player hears 0 while muted (MediaControls.kt: ExoPlayer has one volume), so unmuting restores the volume;
//   looping is `REPEAT_MODE_ONE`, so the player wraps to the start itself and never reports `ended`. Each arrives with
//   the open request and through `setVolume`/`setMuted`/`setLooping`; every state event carries the three.
// - Peak levels (version 4): `levels` reads a local source on this module's executor, never the main
//   thread (AudioLevels.kt: MediaExtractor + MediaCodec to PCM, each frame at its loudest channel, one peak per `perSamples` frames, no size
//   cap, memory in proportion to the output); `progress` streams chunks through `onLevels`; `cancelLevels` and the
//   module's invalidation stop reads. Remote URLs are refused `bad-source`; a namespaced runtime reads only what it may
//   read (AstryxProjectNetworking.isAllowedLocalUri), as `open` plays it.
// - Levels of in-memory bytes (version 5): `appendLevelsBytes` decodes each base64 slice into this
//   module's memory under its request id (never a file); `levels` with `bytes: true` hands those slices to the reader
//   (MediaExtractor over a MediaDataSource on them) and lets go of them; `cancelLevels` and invalidation free staged
//   slices too. A namespaced runtime stages only bytes it already holds (each runtime has its own module and staging).
// - The work is behind the engine-neutral seam (`seam`, the generated AstryxAudioModule interface; platform/seam/README.md):
//   React Native's methods decode their request maps into the seam's records and encode the records it settles back
//   into the maps the module always resolved; the seam's events reach React Native's emitters through its sink.
package org.astryx.platform.media

import androidx.media3.exoplayer.ExoPlayer
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContext
import com.facebook.react.bridge.ReadableMap
import org.astryx.platform.AstryxReactModuleHost
import org.astryx.platform.AstryxRuntime
import org.astryx.platform.NativeAstryxAudioSpec
import org.astryx.platform.SeamGlue
import org.astryx.platform.booleanOrNull
import org.astryx.platform.seam.AstryxAudioModule as AudioSeam
import org.astryx.platform.seam.AstryxAudioModuleEvents
import org.astryx.platform.seam.AstryxAudioSeamLevelsBytesRequest
import org.astryx.platform.seam.AstryxAudioSeamLevelsBytesResult
import org.astryx.platform.seam.AstryxAudioSeamLevelsCancelRequest
import org.astryx.platform.seam.AstryxAudioSeamLevelsRequest
import org.astryx.platform.seam.AstryxAudioSeamLevelsResult
import org.astryx.platform.seam.AstryxAudioSeamLoopingRequest
import org.astryx.platform.seam.AstryxAudioSeamModeRequest
import org.astryx.platform.seam.AstryxAudioSeamModeResult
import org.astryx.platform.seam.AstryxAudioSeamOutputResult
import org.astryx.platform.seam.AstryxAudioSeamMutedRequest
import org.astryx.platform.seam.AstryxAudioSeamNowPlayingRequest
import org.astryx.platform.seam.AstryxAudioSeamOpenRequest
import org.astryx.platform.seam.AstryxAudioSeamQueueItem
import org.astryx.platform.seam.AstryxAudioSeamQueueRequest
import org.astryx.platform.seam.AstryxAudioSeamQueueResult
import org.astryx.platform.seam.AstryxAudioSeamRepeatRequest
import org.astryx.platform.seam.AstryxAudioSeamSkipRequest
import org.astryx.platform.seam.AstryxAudioSeamPlayerRequest
import org.astryx.platform.seam.AstryxAudioSeamRateRequest
import org.astryx.platform.seam.AstryxAudioSeamResult
import org.astryx.platform.seam.AstryxAudioSeamSeekRequest
import org.astryx.platform.seam.AstryxAudioSeamVolumeRequest
import org.astryx.platform.seam.AstryxAudioSeamBitrateRequest
import org.astryx.platform.seam.AstryxAudioSeamCacheInfo
import org.astryx.platform.seam.AstryxAudioSeamCacheLimitRequest
import org.astryx.platform.seam.AstryxAudioSeamCacheResult
import org.astryx.platform.seam.AstryxAudioSeamHeader
import org.astryx.platform.seam.AstryxAudioSeamPreloadRequest
import org.astryx.platform.seam.AstryxAudioSeamTrack
import org.astryx.platform.seam.AstryxAudioSeamTrackRequest

/** Public: the React Native module `AstryxAudio`, created by name through the package; its contract is the JavaScript spec. */
public class AstryxAudioModule(reactContext: ReactApplicationContext) :
    NativeAstryxAudioSpec(reactContext), LifecycleEventListener {

  /** The module's work, behind its native seam (AstryxAudioWork): this module's players, levels and events. */
  private val work = AstryxAudioWork(AstryxReactModuleHost(reactContext))

  /** The engine-neutral seam (the generated `AstryxAudioModule` interface). */
  internal val seam: AudioSeam = work

  init {
    reactContext.addLifecycleEventListener(this)
    seam.eventSink =
        object : AstryxAudioModuleEvents {
          override fun onState(playerId: String, status: String, position: Double, duration: Double, buffered: Double, rate: Double, reason: String, message: String, volume: Double?, isMuted: Boolean?, isLooping: Boolean?, index: Double?, queueLength: Double?, repeatMode: String?) =
              emitOnState(
                  Arguments.createMap().apply {
                    putString("playerId", playerId)
                    putString("status", status)
                    putDouble("position", position)
                    putDouble("duration", duration)
                    putDouble("buffered", buffered)
                    putDouble("rate", rate)
                    putString("reason", reason)
                    putString("message", message)
                    volume?.let { putDouble("volume", it) }
                    isMuted?.let { putBoolean("isMuted", it) }
                    isLooping?.let { putBoolean("isLooping", it) }
                    index?.let { putDouble("index", it) }
                    queueLength?.let { putDouble("queueLength", it) }
                    repeatMode?.let { putString("repeatMode", it) }
                  })

          override fun onLevels(requestId: String, levels: List<Double>, fraction: Double) =
              emitOnLevels(
                  Arguments.createMap().apply {
                    putString("requestId", requestId)
                    putArray("levels", Arguments.createArray().apply { levels.forEach { pushDouble(it) } })
                    putDouble("fraction", fraction)
                  })

          override fun onTracks(playerId: String, text: List<AstryxAudioSeamTrack>, audio: List<AstryxAudioSeamTrack>) {
            fun rows(tracks: List<AstryxAudioSeamTrack>) =
                Arguments.createArray().apply {
                  tracks.forEach {
                    pushMap(Arguments.createMap().apply {
                      putString("trackId", it.trackId)
                      putString("label", it.label)
                      putString("language", it.language)
                      putBoolean("selected", it.selected)
                    })
                  }
                }
            emitOnTracks(Arguments.createMap().apply {
              putString("playerId", playerId)
              putArray("text", rows(text))
              putArray("audio", rows(audio))
            })
          }

          override fun onSession(type: String, phase: String, shouldResume: Boolean, reason: String, outputKind: String, outputName: String) =
              emitOnSession(
                  Arguments.createMap().apply {
                    putString("type", type)
                    putString("phase", phase)
                    putBoolean("shouldResume", shouldResume)
                    putString("reason", reason)
                    putString("outputKind", outputKind)
                    putString("outputName", outputName)
                  })
        }
  }

  override fun getName(): String = NAME

  // The module's behaviour revision (spec evolution rules, README; history in src/specs/NativeAstryxAudio.ts).
  override fun getTypedExportedConstants(): Map<String, Any> = mapOf("version" to seam.constants().version.toInt())

  // ----- React Native's side: request maps decoded into the seam's records, records encoded into the maps it always resolved -----

  override fun isBackgroundAvailable(): Boolean = seam.isBackgroundAvailable()

  override fun open(request: ReadableMap, promise: Promise): Unit =
      seam.open(
          AstryxAudioSeamOpenRequest(
              playerId = request.getString("playerId") ?: "",
              uri = request.getString("uri") ?: "",
              title = request.getString("title") ?: "",
              artist = request.getString("artist") ?: "",
              album = request.getString("album") ?: "",
              artworkUri = request.getString("artworkUri") ?: "",
              background = !request.hasKey("background") || request.getBoolean("background"),
              nowPlaying = !request.hasKey("nowPlaying") || request.getBoolean("nowPlaying"),
              rate = if (request.hasKey("rate")) request.getDouble("rate") else 1.0,
              skipInterval = if (request.hasKey("skipInterval")) request.getDouble("skipInterval") else 15.0,
              video = request.booleanOrNull("video"),
              volume = if (request.hasKey("volume") && !request.isNull("volume")) request.getDouble("volume") else null,
              isMuted = request.booleanOrNull("isMuted"),
              isLooping = request.booleanOrNull("isLooping"),
              resumesAfterInterruption = request.booleanOrNull("resumesAfterInterruption"),
              queue = if (request.hasKey("queue") && !request.isNull("queue")) queueItems(request.getArray("queue")) else null,
              startIndex = if (request.hasKey("startIndex") && !request.isNull("startIndex")) request.getDouble("startIndex") else null,
              repeatMode = if (request.hasKey("repeatMode") && !request.isNull("repeatMode")) request.getString("repeatMode") else null,
              remoteControls = if (request.hasKey("remoteControls") && !request.isNull("remoteControls")) request.getString("remoteControls") else null,
              contentType = request.stringOrNull("contentType"),
              maxBitrate = if (request.hasKey("maxBitrate") && !request.isNull("maxBitrate")) request.getDouble("maxBitrate") else null,
              drmType = request.stringOrNull("drmType"),
              drmLicenseUri = request.stringOrNull("drmLicenseUri"),
              drmCertificateUri = request.stringOrNull("drmCertificateUri"),
              drmContentId = request.stringOrNull("drmContentId"),
              drmHeaders =
                  if (request.hasKey("drmHeaders") && !request.isNull("drmHeaders"))
                      request.getArray("drmHeaders")?.let { array -> (0 until array.size()).mapNotNull { i -> array.getMap(i)?.let { AstryxAudioSeamHeader(it.getString("name") ?: "", it.getString("value") ?: "") } } }
                  else null,
              cache = request.booleanOrNull("cache"),
              forwardBuffer = if (request.hasKey("forwardBuffer") && !request.isNull("forwardBuffer")) request.getDouble("forwardBuffer") else null,
          ),
          SeamGlue.promise(promise) { r: AstryxAudioSeamResult -> result(r.ok, r.reason, r.message) })

  override fun play(request: ReadableMap) {
    seam.play(AstryxAudioSeamPlayerRequest(request.getString("playerId") ?: return))
  }

  override fun pause(request: ReadableMap) {
    seam.pause(AstryxAudioSeamPlayerRequest(request.getString("playerId") ?: return))
  }

  override fun seek(request: ReadableMap) {
    seam.seek(AstryxAudioSeamSeekRequest(request.getString("playerId") ?: return, if (request.hasKey("position")) request.getDouble("position") else 0.0))
  }

  override fun setRate(request: ReadableMap) {
    seam.setRate(AstryxAudioSeamRateRequest(request.getString("playerId") ?: return, if (request.hasKey("rate")) request.getDouble("rate") else 1.0))
  }

  override fun setVolume(request: ReadableMap) {
    val id = request.getString("playerId") ?: return
    if (!request.hasKey("volume") || request.isNull("volume")) return
    seam.setVolume(AstryxAudioSeamVolumeRequest(id, request.getDouble("volume")))
  }

  override fun setMuted(request: ReadableMap) {
    seam.setMuted(AstryxAudioSeamMutedRequest(request.getString("playerId") ?: return, request.booleanOrNull("isMuted") ?: return))
  }

  override fun setLooping(request: ReadableMap) {
    seam.setLooping(AstryxAudioSeamLoopingRequest(request.getString("playerId") ?: return, request.booleanOrNull("isLooping") ?: return))
  }

  override fun close(request: ReadableMap) {
    seam.close(AstryxAudioSeamPlayerRequest(request.getString("playerId") ?: return))
  }

  override fun levels(request: ReadableMap, promise: Promise): Unit =
      seam.levels(
          AstryxAudioSeamLevelsRequest(
              requestId = request.getString("requestId") ?: "",
              uri = request.getString("uri") ?: "",
              perSamples = if (request.hasKey("perSamples")) request.getDouble("perSamples") else 1024.0,
              progress = request.hasKey("progress") && request.getBoolean("progress"),
              bytes = request.booleanOrNull("bytes"),
              contentType = if (request.hasKey("contentType") && !request.isNull("contentType")) request.getString("contentType") else null,
          ),
          SeamGlue.promise(promise) { r: AstryxAudioSeamLevelsResult ->
            Arguments.createMap().apply {
              putString("status", r.status)
              putString("reason", r.reason)
              putString("message", r.message)
              putArray("levels", Arguments.createArray().apply { r.levels.forEach { pushDouble(it) } })
              putDouble("sampleRate", r.sampleRate)
              putDouble("count", r.count)
            }
          })

  override fun setAudioMode(request: ReadableMap, promise: Promise): Unit =
      seam.setAudioMode(
          AstryxAudioSeamModeRequest(
              interruptionMode = request.getString("interruptionMode") ?: "",
              playsInSilentMode = request.booleanOrNull("playsInSilentMode") ?: true,
              allowsRecording = request.booleanOrNull("allowsRecording") ?: false,
              routesThroughEarpiece = request.booleanOrNull("routesThroughEarpiece") ?: false,
          ),
          SeamGlue.promise(promise) { r: AstryxAudioSeamModeResult ->
            Arguments.createMap().apply {
              putString("status", r.status)
              putString("reason", r.reason)
              putString("message", r.message)
            }
          })

  private fun queueItems(array: com.facebook.react.bridge.ReadableArray?): List<AstryxAudioSeamQueueItem> =
      (0 until (array?.size() ?: 0)).mapNotNull { i -> array?.getMap(i) }.map { item ->
        AstryxAudioSeamQueueItem(
            uri = item.getString("uri") ?: "",
            title = item.getString("title") ?: "",
            artist = item.getString("artist") ?: "",
            album = item.getString("album") ?: "",
            artworkUri = item.getString("artworkUri") ?: "",
        )
      }

  override fun setQueue(request: ReadableMap, promise: Promise): Unit =
      seam.setQueue(
          AstryxAudioSeamQueueRequest(
              playerId = request.getString("playerId") ?: "",
              items = queueItems(if (request.hasKey("items")) request.getArray("items") else null),
              startIndex = if (request.hasKey("startIndex")) request.getDouble("startIndex") else 0.0,
              startPosition = if (request.hasKey("startPosition")) request.getDouble("startPosition") else 0.0,
          ),
          SeamGlue.promise(promise) { r: AstryxAudioSeamQueueResult ->
            Arguments.createMap().apply {
              putString("status", r.status)
              putString("reason", r.reason)
              putString("message", r.message)
            }
          })

  override fun skipTo(request: ReadableMap) {
    seam.skipTo(AstryxAudioSeamSkipRequest(request.getString("playerId") ?: return, if (request.hasKey("index")) request.getDouble("index") else return))
  }

  override fun next(request: ReadableMap) {
    seam.next(AstryxAudioSeamPlayerRequest(request.getString("playerId") ?: return))
  }

  override fun previous(request: ReadableMap) {
    seam.previous(AstryxAudioSeamPlayerRequest(request.getString("playerId") ?: return))
  }

  private fun ReadableMap.stringOrNull(key: String): String? = if (hasKey(key) && !isNull(key)) getString(key) else null

  override fun selectTrack(request: ReadableMap) {
    seam.selectTrack(AstryxAudioSeamTrackRequest(request.getString("playerId") ?: return, request.getString("kind") ?: "", request.getString("trackId") ?: ""))
  }

  override fun setMaxBitrate(request: ReadableMap) {
    seam.setMaxBitrate(AstryxAudioSeamBitrateRequest(request.getString("playerId") ?: return, if (request.hasKey("bitrate")) request.getDouble("bitrate") else 0.0))
  }

  private fun cacheAnswer(r: AstryxAudioSeamCacheResult) =
      Arguments.createMap().apply {
        putString("status", r.status)
        putString("reason", r.reason)
        putString("message", r.message)
      }

  override fun preload(request: ReadableMap, promise: Promise): Unit =
      seam.preload(AstryxAudioSeamPreloadRequest(request.getString("uri") ?: ""), SeamGlue.promise(promise) { r: AstryxAudioSeamCacheResult -> cacheAnswer(r) })

  override fun cacheInfo(promise: Promise): Unit =
      seam.cacheInfo(
          SeamGlue.promise(promise) { r: AstryxAudioSeamCacheInfo ->
            Arguments.createMap().apply {
              putString("status", r.status)
              putString("reason", r.reason)
              putString("message", r.message)
              putDouble("bytes", r.bytes)
            }
          })

  override fun clearCache(promise: Promise): Unit =
      seam.clearCache(SeamGlue.promise(promise) { r: AstryxAudioSeamCacheResult -> cacheAnswer(r) })

  override fun setCacheLimit(request: ReadableMap) {
    seam.setCacheLimit(AstryxAudioSeamCacheLimitRequest(if (request.hasKey("bytes")) request.getDouble("bytes") else 0.0))
  }

  override fun setRepeatMode(request: ReadableMap) {
    seam.setRepeatMode(AstryxAudioSeamRepeatRequest(request.getString("playerId") ?: return, request.getString("repeatMode") ?: return))
  }

  override fun setNowPlaying(request: ReadableMap) {
    seam.setNowPlaying(
        AstryxAudioSeamNowPlayingRequest(
            playerId = request.getString("playerId") ?: return,
            title = request.getString("title") ?: "",
            artist = request.getString("artist") ?: "",
            album = request.getString("album") ?: "",
            artworkUri = request.getString("artworkUri") ?: "",
        ))
  }

  override fun getOutput(promise: Promise): Unit =
      seam.getOutput(
          SeamGlue.promise(promise) { r: AstryxAudioSeamOutputResult ->
            Arguments.createMap().apply {
              putString("status", r.status)
              putString("reason", r.reason)
              putString("message", r.message)
              putString("kind", r.kind)
              putString("name", r.name)
            }
          })

  override fun cancelLevels(request: ReadableMap) {
    seam.cancelLevels(AstryxAudioSeamLevelsCancelRequest(request.getString("requestId") ?: return))
  }

  override fun appendLevelsBytes(request: ReadableMap, promise: Promise): Unit =
      seam.appendLevelsBytes(
          AstryxAudioSeamLevelsBytesRequest(request.getString("requestId") ?: "", request.getString("base64") ?: ""),
          SeamGlue.promise(promise) { r: AstryxAudioSeamLevelsBytesResult ->
            Arguments.createMap().apply {
              putString("status", r.status)
              putString("reason", r.reason)
              putString("message", r.message)
            }
          })

  // ----- The work, behind the seam -----

  override fun onHostPause(): Unit = work.onHostPause()

  override fun onHostResume(): Unit = Unit

  override fun onHostDestroy(): Unit = Unit

  private fun result(ok: Boolean, reason: String, message: String) =
      Arguments.createMap().apply {
        putBoolean("ok", ok)
        putString("reason", reason)
        putString("message", message)
      }

  override fun invalidate() {
    work.invalidate()
    reactApplicationContext.removeLifecycleEventListener(this)
    super.invalidate()
  }

  internal companion object {
    const val MODULE_VERSION = AstryxAudioWork.MODULE_VERSION
    const val NAME = "AstryxAudio"

    /** The open player named `id` when the runtime that opened it is `runtime`'s host (AstryxRuntime.hostOf), else null. Main thread. */
    fun playerFor(id: String, runtime: ReactContext): ExoPlayer? = AstryxAudioWork.playerFor(id, AstryxRuntime.hostOf(runtime))

    /** The host context of the runtime whose player is under `id`, or null (no such player). Main thread. */
    fun hostOf(id: String): ReactContext? = AstryxAudioWork.runtimeOf(id) as? ReactContext
  }
}

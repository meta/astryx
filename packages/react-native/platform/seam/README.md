# The native seam

Every native view and module of the platform has a typed, engine-neutral interface: an Objective-C protocol on iOS
and a Kotlin interface on Android. A native class adopts it; an engine reaches the class only through it. React
Native's Fabric glue and any other engine (a direct C caller) then share one set of typed members, and
neither needs the other's classes.

The seam is generated from the same specs as `contracts.json` (`platform/src/specs/**`) by `scripts/native-seam.mjs`,
which `scripts/generate-contracts.mjs` runs. Nothing is written by hand and there is no second manifest:

| Output                                  | Where                                                                                                                                                 |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| iOS protocols, enums, value classes     | `platform/ios/seam/<Name>Host.h` (views), `<Name>Module.h` (modules), `.m` beside a header that declares value classes                                |
| iOS shared types, umbrella              | `platform/ios/seam/AstryxSeamTypes.h`, `platform/ios/seam/AstryxSeam.h`                                                                               |
| Android interfaces, enums, data classes | `platform/android/src/main/java/org/astryx/platform/seam/<Name>Host.kt`, `<Name>Module.kt`, `AstryxSeamTypes.kt` (package `org.astryx.platform.seam`) |

`npm run generate` writes them; `npm run check:generated` fails on a stale, missing or extra file in either folder,
and on a podspec whose public header list does not name every seam header. Never edit them: change the spec.

The iOS headers are public headers of the Core pod (`<AstryxPlatform/AstryxNativeSliderHost.h>`, or
`#import "AstryxNativeSliderHost.h"` inside Core), Objective-C only, so `.mm` and Swift sources both import them. The
Kotlin interfaces are public, so an engine outside the platform module binds them too; their lines in the module's API
record (`platform/android/api/public-api.txt`) are generated with them.

Adopting the seam changes no behaviour.

## Why Objective-C protocols on iOS

Most of the platform's iOS classes are Objective-C++ (`.mm`), a few are Swift. An `@protocol` in a plain Objective-C
header is the one shape both adopt with no change of language: a `.mm` class lists it and `@synthesize`s or
implements the properties; a Swift class conforms natively (`NSObject, AstryxNativeSliderHost`). Every member type is
a C scalar, a C struct, an `NS_ENUM` or an Objective-C object, so a C caller reaches a host through the generated
inline C entry points (`AstryxNativeSliderHostSetValue(host, 0.5)`) with no runtime name lookup. A Swift `@objc`
protocol would make the `.mm` classes import the generated Swift header, couple their build to the Swift module, and
give no C entry points.

## Type mapping

| Spec type                                             | iOS (Objective-C → Swift)                                                              | Android (Kotlin)                                                                                |
| ----------------------------------------------------- | -------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `boolean`                                             | `BOOL` → `Bool`                                                                        | `Boolean`                                                                                       |
| `CodegenTypes.Int32`                                  | `int32_t` → `Int32`                                                                    | `Int`                                                                                           |
| `CodegenTypes.Double`, `CodegenTypes.Float`, `number` | `double` → `Double`                                                                    | `Double`                                                                                        |
| `string`                                              | `NSString *` → `String`                                                                | `String`                                                                                        |
| `ColorValue` (processed)                              | `uint32_t` 0xRRGGBBAA; optional: `AstryxSeamOptionalColor` `{present, rgba}`           | `Int` holding 0xRRGGBBAA bits; optional: `Int?` (`AstryxSeamColor.toArgb` gives Android's ARGB) |
| string union `'a' \| 'b'`                             | `NS_ENUM(NSInteger, <Name>Seam<Prop>)`, cases in spec order, `…Wire()` / `…FromWire()` | `enum class <Name>Seam<Prop>(val wire: String)`, `fromWire()`                                   |
| object / named record                                 | immutable value class `<Name>Seam<Type> : NSObject` with a designated initializer      | `data class <Name>Seam<Type>`                                                                   |
| `ReadonlyArray<T>`                                    | `NSArray<T> *` (scalars as `NSNumber *`)                                               | `List<T>`                                                                                       |
| `UnsafeObject` (no declared shape)                    | `NSDictionary<NSString *, id> *`                                                       | `Map<String, Any?>`                                                                             |
| `UnsafeMixed`                                         | `id`                                                                                   | `Any?`                                                                                          |
| `Promise<T>` (module)                                 | `resolve:(void (^)(T))` + `reject:(AstryxSeamReject)`                                  | `promise: AstryxSeamPromise<T>` (`resolve`, `reject(code, message)`)                            |
| callback `(a: A) => void`                             | block `void (^)(A a)`                                                                  | `(A) -> Unit`                                                                                   |
| event (`DirectEventHandler<P>`, `EventEmitter<P>`)    | method on `<Name>Events` / `<Name>ModuleEvents`, P's fields as arguments               | the same                                                                                        |

**Optional values.** On a view (props and event payloads) an optional scalar without a default reads as React Native's
codegen reads it (`false`, `0`, the first enum case, an empty array), so it is never null; an optional string, colour, record or
untyped value is nullable. In a module's records an optional field of any type is nullable (absent); a nullable
scalar there is a boxed `NSNumber *` on iOS. A spec default (`WithDefault<T, d>`) is written in the member's comment;
the engine applies it, the host never sees "unset".

**Colours** cross as resolved sRGB values. iOS: `AstryxSeamColor.h` turns them into UIColors
(`AstryxSeamUIColor(rgba)`, `AstryxSeamOptionalUIColor(color)`, nil when unset) and back
(`AstryxSeamRGBAFromUIColor(color, traits)`); `AstryxSeamOptionalColorEqual` compares two optional colours. Android:
`AstryxSeamColor.toArgb(rgba)` / `fromArgb(argb)`. Converting an engine's own colour type (React Native's `SharedColor`)
belongs to that engine's glue.

**Known gap: dynamic colours.** A colour that follows the appearance by itself (iOS `PlatformColor('label')`,
`DynamicColorIOS`; Android resource colours) has no single 0xRRGGBBAA value, so the seam cannot carry it yet. The React
Native glue therefore keeps a class's existing colour setters (they receive the platform colour unchanged), and the
class implements the seam's colour property beside them for engines that send resolved values. The library's own
components send theme colours as values, so they are unaffected. A later shape replaces the colour value with a colour
handle that can carry a platform or dynamic colour.

**Names.** A record or enum is `<Name>Seam<Type>`: the `Seam` infix keeps it apart from React Native codegen's C++
names (`facebook::react::<Name><Prop>`, `JS::Native<Module>::<Type>`) in an Objective-C++ file that says
`using namespace facebook::react`. A member whose name the adopting class already has (UIView, NSObject, React
Native's component view, `android.view.View`, TextView) or that is a C, C++ or Objective-C word is `<name>Prop` on both
platforms (`enabledProp`, `layoutDirectionProp`, `tintColorProp`, `animationProp`); a record field so named is
`<name>Field`. The lists are `RESERVED_MEMBERS` and `LANGUAGE_WORDS` in `scripts/native-seam.mjs`. `getConstants` is
`constants` on both platforms (React Native's module base classes already have `getConstants`).

**Known gap: fields a native sends outside its spec.** The Android client identity module adds `simulator: true` to
its key results on an emulator, a field the spec's result record does not declare (the module's constants already
expose `simulator`). A generated record carries only declared fields, so that module adopts the seam once the record
declares the field or the native stops sending it; until then it keeps its React Native path.

## Shapes

**View `<Name>`** (a Fabric native component):

- `<Name>Host`: one settable property per prop, in spec order; one method per command (its arguments typed, the view
  ref dropped); `eventSink` (weak on iOS), the object the view sends its events to; and `didUpdateProps`, called once
  after a batch of changed props (optional on iOS, a no-op default on Android), where a view applies props that go
  together (a button configuration, a selection that applies last).
- `<Name>Events`: one method per event, the payload's fields as arguments (`onIntrinsicSize:(double)width
height:(double)height`); an event with no payload has none. The engine implements it.

**Module `<Name>`** (a Turbo Native Module):

- `<Name>Module`: one method per spec method. A spec method marked optional (`m?()`) is `@optional` on iOS and has a
  default body that throws `UnsupportedOperationException` on Android. Async methods take the typed resolve / reject
  pair; each settles exactly once. A module with events has `eventSink` and `<Name>ModuleEvents`.

## How a class adopts it

The engine sets only changed props, in spec order, then calls `didUpdateProps`. A class keeps its own work in the
setters and in `didUpdateProps`; React Native's glue diffs its old and new props and writes the changed ones through
the host.

iOS, an Objective-C++ view:

```objc
#import "AstryxNativeSliderHost.h"

@interface AstryxNativeSliderView : UIView <AstryxNativeSliderHost>
@end

@implementation AstryxNativeSliderView
@synthesize eventSink = _eventSink;
- (void)setValue:(double)value { _slider.value = (float)value; }
- (void)setEnabledProp:(BOOL)enabled { _slider.enabled = enabled; }
// … one setter per prop …
- (void)restoreValue:(double)value { _slider.value = (float)value; }
- (void)didUpdateProps { [self applyTints]; }
- (void)sliderMoved { [self.eventSink onValueChange:_slider.value]; }
@end
```

Swift conforms the same way (`final class SliderView: UIView, AstryxNativeSliderHost`). The Fabric component view
then owns the host view, writes each changed prop (`if (old.value != new.value) host.value = new.value;`), calls
`didUpdateProps`, and sets `eventSink` to a small object that forwards each event to React Native's event emitter.
A module's work moves the same way into an object that adopts `<Name>Module`; the Turbo Native Module holds it and
forwards (its selectors would meet React Native's `…:resolve:reject:` ones in one class).

Android, a view:

```kotlin
import org.astryx.platform.seam.AstryxNativeSliderEvents
import org.astryx.platform.seam.AstryxNativeSliderHost

internal class AstryxSliderView(context: Context) : FrameLayout(context), AstryxNativeSliderHost {
  override var value: Double = 0.0
    set(v) { field = v; slider.value = v.toFloat() }
  override var enabledProp: Boolean = true
    set(v) { field = v; slider.isEnabled = v }
  // … one property per prop …
  override var eventSink: AstryxNativeSliderEvents? = null
  override fun restoreValue(value: Double) { slider.value = value.toFloat() }
  override fun didUpdateProps() = applyTints()
}
```

A class adopts its seam directly or through a host object it owns. Direct conformance suits an internal class, as
above. A **public** class (a view its manager names in its public signature, a public module class: the ones in
`api/public-api.txt`) keeps its API record as it is by adopting through an internal host object over its own state, so
it gains no public supertype:

```kotlin
public class AstryxWebView(context: Context) : FrameLayout(context) {
  internal val host: AstryxWebViewHost = object : AstryxWebViewHost {
    override var html: String? = null
      set(v) { field = v; loadContent() }
    // … one property per prop, writing the view's own fields …
    override var eventSink: AstryxWebViewEvents? = null
    override fun reload() = this@AstryxWebView.reloadPage()
    override fun didUpdateProps() = this@AstryxWebView.applyPendingLoad()
  }
}
```

The view manager writes changed props through `view.host` and calls `view.host.didUpdateProps()` in
`onAfterUpdateTransaction`; an internal forwarder to React Native's event dispatcher is set as `host.eventSink`. An
engine inside the module reaches the same `host`; an engine outside it creates the view with its own `Context` and
reaches the host through the view's public `seamHost` (`AstryxWebView`, `AstryxPdfView`).

**React-free Android classes.** The classes listed in `platform/android/engine-neutral.txt` compile without React
Native: each lives in a file that imports no React Native package and names no React Native type, and everything it
reaches is listed there too or is the generated seam. React Native's view manager is a thin wrapper in its own file
(`AstryxIconViewManager.kt`, `AstryxVectorViewManager.kt`, `AstryxPdfViewManager.kt`): it creates the view, writes props
through its host, forwards events from an internal `eventSink`, and sets the view's runtime rules (which remote and
file sources a Preview project's view may read). Another engine sets the same rules through the views' public engine
hooks: `AstryxIconView.mayLoadSource` and `AstryxIconView.httpClientFactory`, `AstryxPdfView.mayOpen` and
`AstryxPdfView.documentLabel`. Unset, the icon view draws only bundled and `data:` masks (closed) and the PDF view opens
what the app itself may read, so an engine that runs untrusted projects sets `mayOpen`. `scripts/check-repository.py` and `EngineNeutralSourcesTest`
keep the list honest; a class joins it when its React Native parts have moved out.

Modules follow the same rule: an internal module class may implement `<Name>Module` itself (Kotlin overloads keep React
Native's `ReadableMap` methods beside the typed ones), importing it under an alias where the names meet
(`import org.astryx.platform.seam.AstryxStorageModule as StorageSeam`); a public one holds an internal object that
implements it and forwards its React Native methods there. Making a public class conform directly is an API change
(a new public supertype in the API record), done only on purpose.

**Android modules.** Every Android module that adopts its seam keeps the work in an `Astryx<Name>Work` class in a file
of its own (`AstryxHapticsWork.kt` beside `AstryxHapticsModule.kt`) that imports nothing from React Native, as the iOS
`*Work` / `*Service` classes do. The work takes an `AstryxModuleHost`: the application's `context`, the `runtime` it
serves (compared by identity), that runtime's storage `namespace`, `currentActivity` and `surfaceActivity(rootTag)`,
`checkCapability` (the Preview boundary), `permissionPrompter()`, `clearNetworkCaches`, `bundleUrl` and `compatChecks`.
Lifecycle stays with the engine: a work class that cares has plain `onHostResume`, `onHostPause` and `invalidate`
methods, and a module with events exposes `eventSink` for the engine to set. React Native's host is
`AstryxReactModuleHost` (over the module's `ReactApplicationContext`); the Turbo Native Module builds the work over it,
sets its event sink and forwards each method and lifecycle call. `scripts/check-repository.py` fails any work file that
imports or names React Native. The work classes whose whole closure is React-free are listed in
`platform/android/engine-neutral.txt` with the host, `storage/StorageSpace.kt`, `AstryxPreviewCapability.kt`,
`network/AstryxProjectFiles.kt` and the rules they use, so `EngineNeutralSourcesTest` guards what they reach too; the
list's header names the work classes not listed yet and the helper that still reaches React Native for each. The work
classes are `internal` to the platform module: an engine compiles its glue with the module's sources.

## How another engine binds it

An engine calls the host through the generated C entry points (iOS) or the interface (Android), and implements the
`Events` protocols itself:

- Prop update: `<Name>HostSet<Prop>(host, value)` for each changed prop, then `didUpdateProps` when the host responds
  to it. A direct C caller's setter thunk is that call after casting its instance (`(__bridge id<AstryxNativeSliderHost>)inst`).
- Command: `<Name>Host<Command>(host, args…)`.
- Event: the engine's `<Name>Events` object turns each method into its own typed emit (`sdx_emit_…(node, value)`), and
  is set as `eventSink` before the first prop.
- Module: a typed call into the module object; `resolve` / `reject` settle the engine's promise once.

## Versioning

The seam has no version of its own. It is generated from the specs of one package version, so a class and an engine
built from the same version agree by construction. What a binary implements beyond the revision-1 baseline is named in
the contract features (`platform/contracts/features.json`, `AstryxPlatformInfo.contractFeatures`); an engine reads
those to know which members a contract has, never a seam number. A spec change regenerates the seam in the same
change.

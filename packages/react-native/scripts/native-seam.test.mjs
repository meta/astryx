// Copyright (c) Meta Platforms, Inc. and affiliates.

// The native seam generator (scripts/native-seam.mjs): the type mapping, the shapes, the reserved-name rule, and that
// the checked-in seam matches the specs. Run: node --test scripts/native-seam.test.mjs
import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {specFiles} from './generate-contracts.mjs';
import {assemble, kotlinSymbols, memberName, models, podspecWithSeam, publicApiWithSeam, render, seamOf, syncSeam} from './native-seam.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const VIEW = `
/**
 * A probe view. Platforms: iOS, Android.
 */
import type React from 'react';
import {codegenNativeCommands, codegenNativeComponent} from 'react-native';
import type {CodegenTypes, ColorValue, HostComponent, ViewProps} from 'react-native';

export type ProbeChangeEvent = Readonly<{value: CodegenTypes.Double; label: string}>;
export type ProbeShape = 'rect' | 'capsule';

export interface NativeProps extends ViewProps {
  value?: CodegenTypes.WithDefault<CodegenTypes.Double, 0.5>;
  count?: CodegenTypes.WithDefault<CodegenTypes.Int32, 3>;
  enabled?: CodegenTypes.WithDefault<boolean, true>;
  shown?: boolean;
  shape?: CodegenTypes.WithDefault<ProbeShape, 'capsule'>;
  tint?: ColorValue;
  title?: string;
  items?: ReadonlyArray<Readonly<{id: string; width: CodegenTypes.Float}>>;
  appearance?: Readonly<{colorScheme?: string}>;
  onChange?: CodegenTypes.DirectEventHandler<ProbeChangeEvent>;
  onShow?: CodegenTypes.DirectEventHandler<Readonly<{}>>;
  onClose?: CodegenTypes.DirectEventHandler<null>;
}

export const REVISION = 1;
type ProbeType = HostComponent<NativeProps>;
interface NativeCommands {
  scrollToItem: (viewRef: React.ElementRef<ProbeType>, index: CodegenTypes.Int32, animated: boolean) => void;
}
export const Commands: NativeCommands = codegenNativeCommands<NativeCommands>({supportedCommands: ['scrollToItem']});
export default codegenNativeComponent<NativeProps>('AstryxProbe') as ProbeType;
`;

const MODULE = `
/** A probe module. Platforms: iOS. */
import {TurboModuleRegistry} from 'react-native';
import type {CodegenTypes, TurboModule} from 'react-native';

export type ProbeRequest = {name: string; limit?: CodegenTypes.Double; mode?: 'fast' | 'full'};
export type ProbeResult = {status: string; names: ReadonlyArray<string>};
export type ProbeEvent = {requestId: string; progress: CodegenTypes.Double};

export interface Spec extends TurboModule {
  getConstants(): {version: number};
  run(request: ProbeRequest): Promise<ProbeResult>;
  isSupported?(): boolean;
  readonly onProgress: CodegenTypes.EventEmitter<ProbeEvent>;
}

export const REVISION = 1;
export default TurboModuleRegistry.get<Spec>('AstryxProbeModule');
`;

test('a view: typed props with defaults, a flattened event, a typed command', () => {
  const model = seamOf('platform/src/specs/AstryxProbeNativeComponent.ts', VIEW);
  assert.equal(model.kind, 'view');
  const prop = name => model.props.find(item => item.name === name);
  assert.deepEqual([prop('value').type.k, prop('value').default], ['double', 0.5]);
  assert.deepEqual([prop('count').type.k, prop('count').default], ['int32', 3]);
  assert.deepEqual([prop('enabled').type.k, prop('enabled').default], ['bool', true]);
  // An optional scalar without a default reads as codegen reads it: never null, false.
  assert.deepEqual([prop('shown').nullable, prop('shown').default], [false, false]);
  assert.equal(prop('shape').type.k, 'enum');
  assert.deepEqual(prop('shape').type.values, ['rect', 'capsule']);
  assert.equal(prop('shape').type.name, 'AstryxProbeSeamShape');
  assert.deepEqual([prop('tint').type.k, prop('tint').nullable], ['color', true]);
  assert.deepEqual([prop('title').type.k, prop('title').nullable], ['string', true]);
  assert.equal(prop('items').type.k, 'array');
  assert.equal(prop('items').type.of.name, 'AstryxProbeSeamItemsItem');
  assert.equal(prop('appearance').type.name, 'AstryxProbeSeamAppearance');
  assert.deepEqual(model.commands.map(command => [command.name, command.params.map(param => param.type.k)]), [['scrollToItem', ['int32', 'bool']]]);

  const files = render(assemble([model]));
  const header = files['platform/ios/seam/AstryxProbeHost.h'];
  assert.match(header, /@protocol AstryxProbeHost <NSObject>/);
  assert.match(header, /@property \(nonatomic\) double value;/);
  assert.match(header, /@property \(nonatomic\) BOOL enabledProp;/);
  assert.match(header, /@property \(nonatomic\) AstryxSeamOptionalColor tint;/);
  assert.match(header, /@property \(nonatomic, copy, nullable\) NSString \* title;/);
  assert.match(header, /@property \(nonatomic, copy\) NSArray<AstryxProbeSeamItemsItem \*> \* items;/);
  assert.match(header, /- \(void\)scrollToItem:\(int32_t\)index animated:\(BOOL\)animated;/);
  assert.match(header, /- \(void\)onChange:\(double\)value label:\(NSString \*\)label;/);
  assert.match(header, /- \(void\)onShow;/);
  // A null payload (React Native's Modal events) is no payload: no argument, never a `void` one.
  assert.match(header, /- \(void\)onClose;/);
  assert.doesNotMatch(header, /\(void\)value/);
  assert.match(header, /- \(void\)didUpdateProps;/);
  assert.match(header, /NS_INLINE void AstryxProbeHostSetEnabled\(id<AstryxProbeHost> host, BOOL value\) \{ host\.enabledProp = value; \}/);
  const kotlin = files['platform/android/src/main/java/org/astryx/platform/seam/AstryxProbeHost.kt'];
  assert.match(kotlin, /public interface AstryxProbeHost \{/);
  assert.match(kotlin, /public var enabledProp: Boolean/);
  assert.match(kotlin, /var tint: Int\?/);
  assert.match(kotlin, /var shape: AstryxProbeSeamShape/);
  assert.match(kotlin, /fun scrollToItem\(index: Int, animated: Boolean\)/);
  assert.match(kotlin, /fun onChange\(value: Double, label: String\)/);
  assert.match(kotlin, /fun onClose\(\)/);
  assert.doesNotMatch(kotlin, /value: Unit/);
  assert.match(kotlin, /public enum class AstryxProbeSeamShape\(public val wire: String\)/);
});

test('a module: promise, optional method, constants, typed event sink', () => {
  const model = seamOf('platform/src/specs/NativeAstryxProbeModule.ts', MODULE);
  assert.equal(model.kind, 'module');
  assert.deepEqual(model.methods.map(method => [method.name, method.optional, method.ret.type.k]), [['getConstants', false, 'record'], ['run', false, 'promise'], ['isSupported', true, 'bool']]);
  const request = model.methods[1].params[0].type;
  // Optional fields of a module record are nullable, scalars included.
  assert.deepEqual(request.fields.map(field => [field.name, field.type.k, field.nullable]), [['name', 'string', false], ['limit', 'double', true], ['mode', 'enum', true]]);
  const files = render(assemble([model]));
  const header = files['platform/ios/seam/AstryxProbeModuleModule.h'];
  assert.match(header, /- \(AstryxProbeModuleSeamConstants \*\)constants;/);
  assert.match(header, /- \(void\)run:\(AstryxProbeModuleSeamProbeRequest \*\)request resolve:\(void \(\^\)\(AstryxProbeModuleSeamProbeResult \* value\)\)resolve reject:\(AstryxSeamReject\)reject;/);
  assert.match(header, /@optional\n[^\n]*\n- \(BOOL\)isSupported;/);
  assert.match(header, /@property \(nonatomic, readonly, strong, nullable\) NSNumber \* limit;/);
  assert.match(header, /- \(void\)onProgress:\(NSString \*\)requestId progress:\(double\)progress;/);
  assert.ok(files['platform/ios/seam/AstryxProbeModuleModule.m'].includes('@implementation AstryxProbeModuleSeamProbeRequest'));
  const kotlin = files['platform/android/src/main/java/org/astryx/platform/seam/AstryxProbeModuleModule.kt'];
  assert.match(kotlin, /fun run\(request: AstryxProbeModuleSeamProbeRequest, promise: AstryxSeamPromise<AstryxProbeModuleSeamProbeResult>\)/);
  assert.match(kotlin, /fun isSupported\(\): Boolean \{\n\s+throw UnsupportedOperationException/);
  assert.match(kotlin, /public val limit: Double\? = null,/);
  assert.match(kotlin, /public var eventSink: AstryxProbeModuleModuleEvents\?/);
});

test('members the adopting class already has take the Prop suffix on both platforms', () => {
  for (const name of ['enabled', 'tintColor', 'layoutDirection', 'animation', 'hidden', 'default', 'newValue']) assert.equal(memberName(name), `${name}Prop`);
  for (const name of ['value', 'title', 'axLabel', 'colorScheme']) assert.equal(memberName(name), name);
});

test('a type outside the mapping fails loudly', () => {
  const broken = VIEW.replace('title?: string;', 'title?: SomeUnknownType;');
  assert.throws(() => seamOf('platform/src/specs/AstryxProbeNativeComponent.ts', broken), /SomeUnknownType is outside the seam's mapping/);
});

test('the podspec lists every seam header once, after the hand-kept ones', () => {
  const podspec = "  public_headers = %w[\n    platform/ios/A.h\n    platform/ios/seam/Old.h\n  ]\n";
  const next = podspecWithSeam(podspec, ['platform/ios/seam/B.h', 'platform/ios/seam/A.h']);
  assert.equal(next, '  public_headers = %w[\n    platform/ios/A.h\n    platform/ios/seam/A.h\n    platform/ios/seam/B.h\n  ]\n');
  assert.equal(podspecWithSeam(next, ['platform/ios/seam/A.h', 'platform/ios/seam/B.h']), next);
});

test("the Android seam's public symbols, as the module's API record lists them", () => {
  const files = render(assemble([seamOf('platform/src/specs/AstryxProbeNativeComponent.ts', VIEW)]));
  const symbols = kotlinSymbols(files['platform/android/src/main/java/org/astryx/platform/seam/AstryxProbeHost.kt']);
  for (const symbol of [
    'interface org.astryx.platform.seam.AstryxProbeHost',
    'var org.astryx.platform.seam.AstryxProbeHost.enabledProp',
    'fun org.astryx.platform.seam.AstryxProbeHost.scrollToItem',
    'fun org.astryx.platform.seam.AstryxProbeHost.didUpdateProps',
    'fun org.astryx.platform.seam.AstryxProbeEvents.onChange',
    'enum org.astryx.platform.seam.AstryxProbeSeamShape',
    'val org.astryx.platform.seam.AstryxProbeSeamShape.wire',
    'object org.astryx.platform.seam.AstryxProbeSeamShape.Companion',
    'fun org.astryx.platform.seam.AstryxProbeSeamShape.Companion.fromWire',
    'class org.astryx.platform.seam.AstryxProbeSeamAppearance',
    'val org.astryx.platform.seam.AstryxProbeSeamAppearance.colorScheme',
  ]) assert.ok(symbols.includes(symbol), symbol);
  // Hand-kept lines keep their order and reasons; seam lines replace the old ones in place.
  const api = '# header\n\nclass b.B  # kept\nclass a.A  # kept too\nfun org.astryx.platform.seam.Old.gone  # stale\n';
  assert.equal(publicApiWithSeam(api, ['interface org.astryx.platform.seam.X']), '# header\n\nclass b.B  # kept\nclass a.A  # kept too\ninterface org.astryx.platform.seam.X  # native seam, generated from the specs (platform/seam/README.md): the typed interface an engine binds\n');
});

test('the checked-in seam is current with the specs (every view and module)', () => {
  const all = models(ROOT, specFiles(ROOT));
  assert.ok(all.filter(model => model.kind === 'view').length >= 43);
  assert.ok(all.filter(model => model.kind === 'module').length >= 37);
  assert.deepEqual(syncSeam(ROOT, specFiles(ROOT), {check: true}).problems, []);
});

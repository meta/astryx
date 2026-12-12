// Copyright (c) Meta Platforms, Inc. and affiliates.

// The engine-neutral native seam: typed Objective-C protocols (iOS) and Kotlin interfaces (Android) for every native
// view and module, generated from the same specs as contracts.json (platform/src/specs/**). A view gets `<Name>Host`
// (one typed property per prop, one method per command, an optional end-of-update hook) and `<Name>Events` (one method
// per event, the payload's fields as typed arguments); a module gets `<Name>Module` (one typed method per spec method,
// async results through typed resolve/reject) and, when it emits events, `<Name>ModuleEvents`. Records become value
// classes (iOS) and data classes (Android), string unions become enums. Nothing calls the seam yet: it is the shape a
// class adopts so that the React Native glue and any other engine reach it through the same typed members.
//
// scripts/generate-contracts.mjs runs this beside contracts.json (`npm run generate`; `--check` fails on a stale or
// extra file). The type mapping and the adoption rules are in platform/seam/README.md.
import fs from 'node:fs';
import path from 'node:path';
import {normalizeSpecSource, stripComments} from '../platform/contracts/normalize.mjs';

export const IOS_DIR = 'platform/ios/seam';
export const ANDROID_DIR = 'platform/android/src/main/java/org/astryx/platform/seam';
export const ANDROID_PACKAGE = 'org.astryx.platform.seam';
export const PODSPEC = 'AstryxPlatform.podspec';
export const SEAM_README = 'platform/seam/README.md';
const GENERATOR = 'scripts/native-seam.mjs';

// ---- What a spec registers, read from its canonical tokens ----
// The normaliser's token string (platform/contracts/normalize.mjs) is the same whatever the formatting: strings are
// double-quoted values, spaces stand only between words, `;` is the one separator. So these readers do not depend on
// quotes, wrapping or trailing separators in the spec.

/** The name a spec registers with React Native (`codegenNativeComponent<…>('Name')` for a view, `TurboModuleRegistry.get<…>('Name')` or `getEnforcing` for a module), or undefined. */
export function registryName(text, kind) {
  const source = normalizeSpecSource(text);
  const pattern = kind === 'view' ? /\bcodegenNativeComponent<[^>]*>\("([^"]+)"/ : /\bTurboModuleRegistry\.get(?:Enforcing)?<[^>]*>\("([^"]+)"/;
  return pattern.exec(source)?.[1];
}

/** The command names a view spec's `codegenNativeCommands({supportedCommands: [...]})` lists, in order. */
export function supportedCommands(text) {
  const list = /\bsupportedCommands:\[([^\]]*)\]/.exec(normalizeSpecSource(text))?.[1] ?? '';
  return [...list.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map(match => JSON.parse(`"${match[1]}"`));
}

// ---- Tokens and the type grammar the specs use (codegen's subset of TypeScript) ----

/** Tokens of a comment-free source: identifiers (dotted names joined), strings, numbers and punctuation. */
export function tokenize(source) {
  const tokens = [];
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    if (/\s/.test(ch)) {
      i += 1;
    } else if (/[A-Za-z_$]/.test(ch)) {
      let j = i + 1;
      while (j < source.length && /[\w$.]/.test(source[j])) j += 1;
      tokens.push({t: 'id', v: source.slice(i, j)});
      i = j;
    } else if (ch === "'" || ch === '"' || ch === '`') {
      let j = i + 1;
      let value = '';
      while (j < source.length && source[j] !== ch) {
        if (source[j] === '\\') {
          value += source[j + 1];
          j += 2;
        } else value += source[j++];
      }
      tokens.push({t: 'str', v: value});
      i = j + 1;
    } else if (/[0-9]/.test(ch) || (ch === '-' && /[0-9]/.test(source[i + 1] ?? ''))) {
      let j = i + 1;
      while (j < source.length && /[0-9.eE_xXa-fA-F]/.test(source[j])) j += 1;
      tokens.push({t: 'num', v: source.slice(i, j)});
      i = j;
    } else if (ch === '=' && source[i + 1] === '>') {
      tokens.push({t: 'p', v: '=>'});
      i += 2;
    } else if (ch === '.' && source.slice(i, i + 3) === '...') {
      tokens.push({t: 'p', v: '...'});
      i += 3;
    } else {
      tokens.push({t: 'p', v: ch});
      i += 1;
    }
  }
  return tokens;
}

class Parser {
  constructor(tokens, pos = 0) {
    this.tokens = tokens;
    this.pos = pos;
  }
  peek(offset = 0) {
    return this.tokens[this.pos + offset];
  }
  is(v, offset = 0) {
    const token = this.peek(offset);
    return token !== undefined && token.t !== 'str' && token.v === v;
  }
  take(v) {
    const token = this.tokens[this.pos];
    if (v !== undefined && (!token || token.v !== v || token.t === 'str')) throw new Error(`expected '${v}' at token ${this.pos}, found '${token?.v}'`);
    this.pos += 1;
    return token;
  }
  /** type := '|'? postfix ('|' postfix)* */
  type() {
    if (this.is('|')) this.take('|');
    const options = [this.postfix()];
    while (this.is('|')) {
      this.take('|');
      options.push(this.postfix());
    }
    return options.length === 1 ? options[0] : {n: 'union', options};
  }
  postfix() {
    let node = this.primary();
    while (this.is('[') && this.is(']', 1)) {
      this.take('[');
      this.take(']');
      node = {n: 'ref', name: 'ReadonlyArray', args: [node]};
    }
    return node;
  }
  primary() {
    const token = this.peek();
    if (!token) throw new Error('unexpected end of a type');
    if (token.t === 'str') {
      this.take();
      return {n: 'lit', v: token.v};
    }
    if (token.t === 'num') {
      this.take();
      return {n: 'num', v: Number(token.v)};
    }
    if (token.v === '{') return this.object();
    if (token.v === '(') {
      // A function type `(params) => ret` or a parenthesised type.
      let depth = 0;
      let j = this.pos;
      for (; j < this.tokens.length; j++) {
        if (this.tokens[j].v === '(' && this.tokens[j].t === 'p') depth += 1;
        else if (this.tokens[j].v === ')' && this.tokens[j].t === 'p') {
          depth -= 1;
          if (depth === 0) break;
        }
      }
      if (this.tokens[j + 1]?.v === '=>') {
        const params = this.params();
        this.take('=>');
        return {n: 'fn', params, ret: this.type()};
      }
      this.take('(');
      const inner = this.type();
      this.take(')');
      return inner;
    }
    if (token.t === 'id') {
      this.take();
      if (token.v === 'readonly') return this.primary();
      const args = [];
      if (this.is('<')) {
        this.take('<');
        args.push(this.type());
        while (this.is(',')) {
          this.take(',');
          if (this.is('>')) break; // a trailing comma
          args.push(this.type());
        }
        this.take('>');
      }
      return {n: 'ref', name: token.v, args};
    }
    throw new Error(`unexpected '${token.v}' in a type`);
  }
  params() {
    this.take('(');
    const params = [];
    while (!this.is(')')) {
      const name = this.take().v;
      const optional = this.is('?');
      if (optional) this.take('?');
      this.take(':');
      params.push({name, optional, type: this.type()});
      if (this.is(',')) this.take(',');
    }
    this.take(')');
    return params;
  }
  /** `{ member; … }`: properties `readonly? name?: type` and methods `name?(params): ret`. */
  object() {
    this.take('{');
    const members = [];
    while (!this.is('}')) {
      if (this.is(';') || this.is(',')) {
        this.take();
        continue;
      }
      if (this.is('readonly')) this.take('readonly');
      const nameToken = this.take();
      const name = nameToken.v;
      const optional = this.is('?');
      if (optional) this.take('?');
      if (this.is('(')) {
        const params = this.params();
        this.take(':');
        members.push({name, optional, method: true, params, type: this.type()});
      } else {
        this.take(':');
        members.push({name, optional, type: this.type()});
      }
    }
    this.take('}');
    return {n: 'object', members};
  }
}

/** The file's type aliases and interfaces by name (`type X = …;`, `interface X extends … { … }`), as parse trees. */
export function declarations(source) {
  const tokens = tokenize(stripComments(source));
  const out = new Map();
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token.t !== 'id') continue;
    if (token.v === 'type' && tokens[i + 1]?.t === 'id' && tokens[i + 2]?.v === '=') {
      try {
        const parser = new Parser(tokens, i + 3);
        out.set(tokens[i + 1].v, parser.type());
        i = parser.pos;
      } catch {
        // A declaration outside the codegen subset (never one a spec member reaches: resolving it would fail loudly).
      }
    } else if (token.v === 'interface' && tokens[i + 1]?.t === 'id') {
      let j = i + 2;
      while (j < tokens.length && tokens[j].v !== '{') j += 1;
      try {
        const parser = new Parser(tokens, j);
        out.set(tokens[i + 1].v, parser.object());
        i = parser.pos;
      } catch {
        // As above.
      }
    }
  }
  return out;
}

// ---- Seam types ----

const SCALARS = {boolean: 'bool', string: 'string', number: 'double', 'CodegenTypes.Double': 'double', 'CodegenTypes.Float': 'double', 'CodegenTypes.Int32': 'int32', Double: 'double', Float: 'double', Int32: 'int32', void: 'void'};
const UNTYPED = new Set(['CodegenTypes.UnsafeObject', 'UnsafeObject', 'Object', 'CodegenTypes.UnsafeMixed', 'UnsafeMixed']);
const COLORS = new Set(['ColorValue', 'ProcessedColorValue']);
const ARRAYS = new Set(['ReadonlyArray', 'Array', '$ReadOnlyArray']);
const READONLY = new Set(['Readonly', '$ReadOnly']);

export const pascal = text => {
  const words = String(text).replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[^A-Za-z0-9]+/).filter(Boolean);
  return words.map(word => word[0].toUpperCase() + word.slice(1)).join('');
};
const lowerFirst = text => text[0].toLowerCase() + text.slice(1);
const upperFirst = text => text[0].toUpperCase() + text.slice(1);

/**
 * Names a host's members never take as they are, because the class that adopts the host already has them (UIView,
 * UIResponder, NSObject, React Native's component view on iOS; android.view.View and TextView's accessors on
 * Android), or because they are C, C++ or Objective-C words (the headers compile in Objective-C++). Such a member is
 * named `<name>Prop` on both platforms.
 */
export const RESERVED_MEMBERS = new Set([
  // iOS: UIView / UIResponder / NSObject / RCTViewComponentView.
  'alpha', 'backgroundColor', 'bounds', 'center', 'class', 'clipsToBounds', 'contentMode', 'contentView', 'debugDescription', 'description', 'focused', 'frame', 'hash', 'hidden', 'layer', 'mask', 'maskView', 'nativeId', 'opaque', 'overrideUserInterfaceStyle', 'props', 'self', 'semanticContentAttribute', 'subviews', 'superclass', 'superview', 'tag', 'tintColor', 'traitCollection', 'transform', 'userInteractionEnabled', 'window', 'zIndex',
  'accessibilityLabel', 'accessibilityHint', 'accessibilityValue', 'accessibilityTraits', 'accessibilityIdentifier',
  // Android: View / TextView accessors a Kotlin property would override by accident.
  'activated', 'animation', 'background', 'bottom', 'clickable', 'contentDescription', 'context', 'display', 'elevation', 'enabled', 'fitsSystemWindows', 'focusable', 'foreground', 'gravity', 'handler', 'height', 'hint', 'hovered', 'id', 'importantForAccessibility', 'isActivated', 'isClickable', 'isEnabled', 'isFocused', 'isHovered', 'isOpaque', 'isPressed', 'isSelected', 'isShown', 'keepScreenOn', 'labelFor', 'layoutDirection', 'left', 'longClickable', 'matrix', 'minimumHeight', 'minimumWidth', 'outlineProvider', 'overScrollMode', 'padding', 'parent', 'pressed', 'resources', 'right', 'rootView', 'rotation', 'saveEnabled', 'scaleX', 'scaleY', 'scrollX', 'scrollY', 'selected', 'stateDescription', 'text', 'textAlignment', 'textDirection', 'tooltipText', 'top', 'transitionName', 'translationX', 'translationY', 'visibility', 'width', 'x', 'y', 'z',
]);
/** C, C++ and Objective-C words: any member, field or argument with one of these names takes a suffix. */
export const LANGUAGE_WORDS = new Set(['and', 'auto', 'bool', 'break', 'case', 'catch', 'char', 'class', 'const', 'continue', 'default', 'delete', 'do', 'double', 'else', 'enum', 'explicit', 'export', 'extern', 'false', 'float', 'for', 'friend', 'goto', 'id', 'if', 'in', 'inline', 'int', 'long', 'mutable', 'namespace', 'new', 'nil', 'not', 'operator', 'or', 'out', 'private', 'protected', 'public', 'register', 'return', 'short', 'signed', 'sizeof', 'static', 'struct', 'super', 'switch', 'template', 'this', 'throw', 'true', 'try', 'typedef', 'typename', 'union', 'unsigned', 'using', 'virtual', 'void', 'volatile', 'while', 'YES', 'NO', 'SEL', 'BOOL', 'Class', 'IMP', 'inout', 'oneway', 'bycopy', 'byref', 'self']);
/** Field names a value class (NSObject) or a data class already has. */
const RESERVED_FIELDS = new Set(['class', 'debugDescription', 'description', 'hash', 'self', 'superclass', 'zone', 'copy', 'equals', 'hashCode', 'toString']);
const KOTLIN_WORDS = new Set(['as', 'break', 'class', 'continue', 'do', 'else', 'false', 'for', 'fun', 'if', 'in', 'interface', 'is', 'null', 'object', 'package', 'return', 'super', 'this', 'throw', 'true', 'try', 'typealias', 'typeof', 'val', 'var', 'when', 'while']);
/** Objective-C ownership method families: a getter in one of these is renamed (ARC reads ownership from the name). */
const OWNERSHIP_PREFIX = /^(new|copy|mutableCopy|alloc|init)($|[A-Z])/;

export const memberName = name => (RESERVED_MEMBERS.has(name) || LANGUAGE_WORDS.has(name) || OWNERSHIP_PREFIX.test(name) ? `${name}Prop` : name);
export const fieldName = name => (RESERVED_FIELDS.has(name) || LANGUAGE_WORDS.has(name) || OWNERSHIP_PREFIX.test(name) ? `${name}Field` : name);
const argName = name => (LANGUAGE_WORDS.has(name) ? `${name}Value` : name);
const kt = name => (KOTLIN_WORDS.has(name) ? `\`${name}\`` : name);

/**
 * Resolves spec types to seam types. One per contract file; named types (records, enums) register in the shared
 * `registry` under `<Contract>Seam<Name>`, so the generated names never meet React Native codegen's C++ names
 * (`facebook::react::<Contract><Prop>`, `JS::Native<Module>::<Type>`) in an Objective-C++ file.
 */
class Resolver {
  constructor(contract, kind, decls, registry) {
    this.contract = contract;
    this.kind = kind;
    this.decls = decls;
    this.registry = registry;
    this.aliasCache = new Map();
    this.types = [];
  }
  typeName(hint) {
    const base = pascal(hint);
    const stem = this.contract.replace(/^Astryx/, '');
    const trimmed = base.startsWith(stem) && base.length > stem.length ? base.slice(stem.length) : base;
    return `${this.contract}Seam${trimmed}`;
  }
  register(type) {
    const key = JSON.stringify(type);
    const existing = this.registry.get(type.name);
    if (existing && existing.key !== key) {
      // Two shapes want one name: the second takes a numeric suffix (stable: spec order is sorted).
      let n = 2;
      while (this.registry.has(`${type.name}${n}`) && this.registry.get(`${type.name}${n}`).key !== key) n += 1;
      type.name = `${type.name}${n}`;
      return this.register(type);
    }
    if (!existing) {
      this.registry.set(type.name, {key, type});
      this.types.push(type);
    } else if (!this.types.includes(existing.type)) this.types.push(existing.type);
    return existing?.type ?? type;
  }
  /** `{type, nullable, default}` for a node; `hint` names a record or an enum the node defines. */
  resolve(node, hint, where) {
    if (node.n === 'union') {
      const nonNull = node.options.filter(option => !(option.n === 'ref' && (option.name === 'null' || option.name === 'undefined')));
      const nullable = nonNull.length !== node.options.length;
      if (nonNull.length && nonNull.every(option => option.n === 'lit')) return {type: this.enumOf(nonNull.map(option => option.v), hint), nullable};
      if (nonNull.length === 1) {
        const inner = this.resolve(nonNull[0], hint, where);
        return {...inner, nullable: nullable || inner.nullable};
      }
      if (nonNull.every(option => option.n === 'num')) return {type: {k: 'double'}, nullable};
      throw new Error(`${where}: a union the seam cannot type (${JSON.stringify(node).slice(0, 120)})`);
    }
    if (node.n === 'lit') return {type: this.enumOf([node.v], hint), nullable: false};
    if (node.n === 'object') return {type: this.recordOf(node, hint, where), nullable: false};
    if (node.n === 'fn') return {type: {k: 'callback', params: node.params.map(param => this.param(param, `${hint}${pascal(param.name)}`, where))}, nullable: false};
    if (node.n !== 'ref') throw new Error(`${where}: an unexpected type node ${node.n}`);
    const {name, args} = node;
    if (SCALARS[name]) return {type: {k: SCALARS[name]}, nullable: false};
    if (name === 'null' || name === 'undefined') return {type: {k: 'void'}, nullable: true};
    if (COLORS.has(name)) return {type: {k: 'color'}, nullable: false};
    if (UNTYPED.has(name)) return {type: {k: name.endsWith('Mixed') ? 'mixed' : 'untyped'}, nullable: false};
    if (READONLY.has(name)) return this.resolve(args[0], hint, where);
    if (ARRAYS.has(name)) {
      const element = this.resolve(args[0], `${hint}Item`, where);
      return {type: {k: 'array', of: element.type, ofNullable: element.nullable}, nullable: false};
    }
    if (name === 'CodegenTypes.WithDefault' || name === 'WithDefault') {
      const inner = this.resolve(args[0], hint, where);
      const value = args[1];
      const fallback = value?.n === 'lit' ? value.v : value?.n === 'num' ? value.v : value?.n === 'ref' ? ({true: true, false: false}[value.name] ?? value.name) : undefined;
      return {...inner, nullable: inner.nullable || fallback === 'null', default: fallback === 'null' ? undefined : fallback};
    }
    if (/(?:^|\.)(?:Direct|Bubbling)EventHandler$/.test(name)) return {type: {k: 'event', payload: args[0] ? this.resolve(args[0], hint, where).type : null}, nullable: false};
    if (/(?:^|\.)EventEmitter$/.test(name)) return {type: {k: 'emitter', payload: args[0] ? this.resolve(args[0], hint, where).type : null}, nullable: false};
    if (name === 'Promise') {
      const inner = this.resolve(args[0], hint, where);
      return {type: {k: 'promise', of: inner.type, ofNullable: inner.nullable}, nullable: false};
    }
    if (this.decls.has(name)) {
      if (!this.aliasCache.has(name)) {
        this.aliasCache.set(name, null);
        this.aliasCache.set(name, this.resolve(this.decls.get(name), name, `${where} (${name})`));
      }
      const cached = this.aliasCache.get(name);
      if (!cached) throw new Error(`${where}: ${name} refers to itself`);
      return cached;
    }
    throw new Error(`${where}: the type ${name} is outside the seam's mapping (platform/seam/README.md)`);
  }
  param(param, hint, where) {
    const resolved = this.resolve(param.type, hint, where);
    return {name: param.name, ...resolved, nullable: resolved.nullable || param.optional, optional: param.optional};
  }
  enumOf(values, hint) {
    return this.register({k: 'enum', name: this.typeName(hint), values: [...values]});
  }
  recordOf(node, hint, where) {
    const fields = node.members.filter(member => !member.method).map(member => {
      const resolved = this.resolve(member.type, `${hint}${pascal(member.name)}`, `${where}.${member.name}`);
      return settle({name: member.name, ...resolved, optional: member.optional}, this.kind);
    });
    return this.register({k: 'record', name: this.typeName(hint), fields});
  }
}

/**
 * Optional members follow the engine they replace: on a view (props, event payloads) an optional scalar without a
 * default reads as React Native codegen reads it (false, 0, the first enum value; an array: empty), so it stays non-null;
 * an optional string, colour, record or untyped value is nullable. In a module record an optional field of any type is nullable
 * (the field may be absent).
 */
function settle(item, kind) {
  const scalar = ['bool', 'int32', 'double', 'enum'].includes(item.type.k);
  const nullable = kind === 'view' && scalar && !item.nullable ? false : item.nullable || item.optional;
  let fallback = item.default;
  if (kind === 'view' && item.optional && fallback === undefined && scalar) fallback = item.type.k === 'bool' ? false : item.type.k === 'enum' ? item.type.values[0] : 0;
  // An optional array on a view reads as codegen reads it too: empty, never null.
  return {...item, nullable: kind === 'view' && (scalar || item.type.k === 'array') ? false : nullable, default: fallback};
}

/** The seam model of one spec: null for a file that declares no native contract. */
export function seamOf(relative, text, registry = new Map()) {
  const file = path.posix.basename(relative);
  const isView = /NativeComponent\.ts$/.test(file);
  const isModule = /^Native[A-Z]\w*\.ts$/.test(file);
  const name = isView ? registryName(text, 'view') : isModule ? registryName(text, 'module') : undefined;
  if (!name) return null;
  const decls = declarations(text);
  const kind = isView ? 'view' : 'module';
  const resolver = new Resolver(name, kind, decls, registry);
  if (isView) {
    const props = decls.get('NativeProps');
    if (!props || props.n !== 'object') throw new Error(`${relative}: no NativeProps interface`);
    const members = [];
    const events = [];
    for (const member of props.members) {
      const resolved = resolver.resolve(member.type, member.name, `${relative} NativeProps.${member.name}`);
      if (resolved.type.k === 'event') events.push({name: member.name, payload: resolved.type.payload});
      else members.push(settle({name: member.name, ...resolved, optional: member.optional}, 'view'));
    }
    const commandsNode = decls.get('NativeCommands');
    const supported = supportedCommands(text);
    const commands = [];
    for (const command of supported) {
      const member = commandsNode?.members.find(item => item.name === command);
      const fn = member?.method ? {params: member.params} : member?.type;
      if (!fn?.params) throw new Error(`${relative}: command ${command} has no typed declaration in NativeCommands`);
      commands.push({name: command, params: fn.params.slice(1).map(param => settle(resolver.param(param, `${command}${pascal(param.name)}`, `${relative} ${command}`), 'view'))});
    }
    return {kind, name, spec: relative, platforms: platformsLine(text), props: members, events, commands};
  }
  const spec = decls.get('Spec');
  if (!spec || spec.n !== 'object') throw new Error(`${relative}: no Spec interface`);
  const methods = [];
  const emitters = [];
  for (const member of spec.members) {
    const where = `${relative} Spec.${member.name}`;
    if (!member.method) {
      const resolved = resolver.resolve(member.type, member.name, where);
      if (resolved.type.k === 'emitter') emitters.push({name: member.name, payload: resolved.type.payload});
      else if (resolved.type.k === 'callback') methods.push({name: member.name, optional: member.optional, params: resolved.type.params.map(param => settle(param, 'module')), ret: {type: {k: 'void'}, nullable: false}});
      else throw new Error(`${where}: a Spec property that is neither an EventEmitter nor a function`);
      continue;
    }
    const params = member.params.map(param => settle(resolver.param(param, `${member.name}${pascal(param.name)}`, where), 'module'));
    const ret = resolver.resolve(member.type, member.name === 'getConstants' ? 'Constants' : `${member.name}Result`, where);
    methods.push({name: member.name, optional: member.optional, params, ret});
  }
  return {kind, name, spec: relative, platforms: platformsLine(text), methods, emitters};
}

const platformsLine = text => {
  const line = /Platforms:\s*([^.(]*)/.exec(/\/\*\*([\s\S]*?)\*\//.exec(text)?.[1] ?? '')?.[1] ?? '';
  const named = line.split(',').map(item => item.trim().toLowerCase()).filter(item => item === 'ios' || item === 'android');
  return named.length ? [...new Set(named)].sort() : ['android', 'ios'];
};

// ---- Objective-C ----

const OBJC_SCALAR = {bool: 'BOOL', int32: 'int32_t', double: 'double', color: 'uint32_t'};
const SWIFT_SCALAR = {bool: 'Bool', int32: 'Int32', double: 'Double', color: 'UInt32'};

/** The Objective-C type for a seam type; `boxed` for a collection element. */
function objcType(type, {nullable = false, boxed = false} = {}) {
  const n = ptr => `${ptr}${nullable ? ' _Nullable' : ''}`;
  switch (type.k) {
    case 'bool':
    case 'int32':
    case 'double':
      if (boxed || nullable) return n('NSNumber *');
      return OBJC_SCALAR[type.k];
    case 'color':
      if (boxed) return 'NSNumber *';
      return nullable ? 'AstryxSeamOptionalColor' : 'uint32_t';
    case 'enum':
      if (boxed || nullable) return n('NSNumber *');
      return type.name;
    case 'string':
      return n('NSString *');
    case 'record':
      return n(`${type.name} *`);
    case 'array':
      return n(`NSArray<${objcType(type.of, {boxed: true})}> *`);
    case 'untyped':
      return n('NSDictionary<NSString *, id> *');
    case 'mixed':
      return nullable ? 'id _Nullable' : 'id';
    case 'callback':
      return `void (^${nullable ? '_Nullable' : ''})(${type.params.length ? type.params.map(param => `${objcType(param.type, {nullable: param.nullable})} ${argName(param.name)}`).join(', ') : 'void'})`;
    case 'void':
      return 'void';
    default:
      throw new Error(`no Objective-C type for ${type.k}`);
  }
}

const isObject = type => ['string', 'record', 'array', 'untyped', 'mixed'].includes(type.k);

function propertyAttributes(item) {
  const attrs = ['nonatomic'];
  if (item.type.k === 'string' || item.type.k === 'array' || item.type.k === 'untyped') attrs.push('copy');
  else if (isObject(item.type) || (item.nullable && item.type.k !== 'color')) attrs.push('strong');
  if (item.nullable && item.type.k !== 'color') attrs.push('nullable');
  return attrs.join(', ');
}

const docDefault = item => {
  const parts = [];
  if (item.default !== undefined) parts.push(`Default: ${typeof item.default === 'string' ? `'${item.default}'` : item.default}.`);
  if (item.type.k === 'color') parts.push(item.nullable ? 'Colour as 0xRRGGBBAA; `present` NO when unset.' : 'Colour as 0xRRGGBBAA.');
  if (item.type.k === 'enum' && item.nullable) parts.push(`Boxed ${item.type.name}; nil when absent.`);
  if (['bool', 'int32', 'double'].includes(item.type.k) && item.nullable) parts.push('Boxed; nil when absent.');
  if (item.type.k === 'array' && ['bool', 'int32', 'double', 'color', 'enum'].includes(item.type.of.k)) parts.push(`Elements are ${item.type.of.k === 'enum' ? item.type.of.name : SWIFT_SCALAR[item.type.of.k]} values.`);
  if (item.type.k === 'untyped') parts.push('The spec declares no shape.');
  return parts.join(' ');
};

const enumCase = value => (value === '' ? 'Default' : /^[0-9]/.test(value) ? `Value${pascal(value)}` : pascal(value) || 'Default');

function objcEnum(type) {
  const cases = type.values.map((value, index) => `  ${type.name}${enumCase(value)} = ${index}, // '${value}'`);
  const wires = type.values.map(value => `@"${value}"`).join(', ');
  return [
    `/** The spec's string union: ${type.values.map(value => `'${value}'`).join(', ')}. */`,
    `typedef NS_ENUM(NSInteger, ${type.name}) {`,
    ...cases,
    '};',
    `/** The spec's string for a case (the wire value). */`,
    `NS_INLINE NSString *${type.name}Wire(${type.name} value) {`,
    `  NSArray<NSString *> *wires = @[ ${wires} ];`,
    `  return (value >= 0 && (NSUInteger)value < wires.count) ? wires[(NSUInteger)value] : wires[0];`,
    '}',
    `/** The case for a spec string; the first case for any other string. */`,
    `NS_INLINE ${type.name} ${type.name}FromWire(NSString *_Nullable wire) {`,
    `  NSUInteger index = wire ? [@[ ${wires} ] indexOfObject:wire] : NSNotFound;`,
    `  return index == NSNotFound ? (${type.name})0 : (${type.name})index;`,
    '}',
  ].join('\n');
}

function objcRecordInterface(type) {
  const lines = [`/** A value record (immutable). */`, `@interface ${type.name} : NSObject`];
  for (const field of type.fields) {
    const doc = docDefault(field);
    if (doc) lines.push(`/** ${doc} */`);
    const attrs = propertyAttributes(field).replace('strong', 'strong').replace(/^nonatomic/, 'nonatomic, readonly');
    lines.push(`@property (${attrs}) ${objcType(field.type, {nullable: field.nullable}).replace(' _Nullable', '')} ${fieldName(field.name)};`);
  }
  if (type.fields.length) {
    const parts = type.fields.map((field, index) => `${index === 0 ? `initWith${upperFirst(fieldName(field.name))}` : fieldName(field.name)}:(${objcType(field.type, {nullable: field.nullable})})${argName(fieldName(field.name))}`);
    lines.push(`- (instancetype)${parts.join(' ')} NS_DESIGNATED_INITIALIZER;`);
    lines.push('- (instancetype)init NS_UNAVAILABLE;', '+ (instancetype)new NS_UNAVAILABLE;');
  }
  lines.push('@end');
  return lines.join('\n');
}

function objcRecordImplementation(type) {
  const lines = [`@implementation ${type.name}`];
  if (type.fields.length) {
    const parts = type.fields.map((field, index) => `${index === 0 ? `initWith${upperFirst(fieldName(field.name))}` : fieldName(field.name)}:(${objcType(field.type, {nullable: field.nullable})})${argName(fieldName(field.name))}`);
    lines.push(`- (instancetype)${parts.join(' ')}`, '{', '  if ((self = [super init])) {');
    for (const field of type.fields) {
      const value = argName(fieldName(field.name));
      const copy = ['string', 'array', 'untyped'].includes(field.type.k) ? `[${value} copy]` : value;
      lines.push(`    _${fieldName(field.name)} = ${copy};`);
    }
    lines.push('  }', '  return self;', '}');
  }
  lines.push('@end');
  return lines.join('\n');
}

const selector = (name, params, extra = []) => {
  const all = [...params.map(param => ({label: argName(param.name), type: objcType(param.type, {nullable: param.nullable}), name: argName(param.name)})), ...extra];
  if (!all.length) return name;
  return all.map((part, index) => `${index === 0 ? name : part.label}:(${part.type})${part.name}`).join(' ');
};

const fileHeader = (what, spec) => `// Copyright (c) Meta Platforms, Inc. and affiliates.

// GENERATED by ${GENERATOR} from ${spec}${what ? ` (${what})` : ''}. Do not edit; run \`npm run generate\`.
// The engine-neutral native seam: see platform/seam/README.md.`;

function iosView(model) {
  const host = `${model.name}Host`;
  const events = `${model.name}Events`;
  const out = [fileHeader('', model.spec), '', '#import <Foundation/Foundation.h>', '', '#import "AstryxSeamTypes.h"', ...model.imports.map(stem => `#import "${stem}.h"`), '', 'NS_ASSUME_NONNULL_BEGIN', ''];
  for (const type of model.ownTypes.filter(item => item.k === 'enum')) out.push(objcEnum(type), '');
  for (const type of model.ownTypes.filter(item => item.k === 'record')) out.push(objcRecordInterface(type), '');
  out.push(`@protocol ${events};`, '');
  out.push(`/** ${model.name}'s props and commands (platforms: ${model.platforms.join(', ')}). The view adopts it; the engine sets only changed props, then calls didUpdateProps. */`);
  out.push(`@protocol ${host} <NSObject>`);
  for (const prop of model.props) {
    const doc = docDefault(prop);
    out.push(`/** \`${prop.name}\`.${doc ? ` ${doc}` : ''} */`);
    out.push(`@property (${propertyAttributes(prop)}) ${objcType(prop.type, {nullable: prop.nullable}).replace(' _Nullable', '')} ${memberName(prop.name)};`);
  }
  if (model.events.length) out.push(`/** Where the view sends its events; the engine sets it before the first prop. */`, `@property (nonatomic, weak, nullable) id<${events}> eventSink;`);
  for (const command of model.commands) out.push(`/** Command \`${command.name}\`. */`, `- (void)${selector(memberName(command.name), command.params)};`);
  out.push('@optional', '/** Called once after a batch of changed props (an update), so grouped props apply once. */', '- (void)didUpdateProps;', '@end', '');
  out.push(`/** ${model.name}'s events: one method per event, the payload's fields as arguments. The engine implements it. */`, `@protocol ${events} <NSObject>`);
  for (const event of model.events) out.push(`- (void)${selector(event.name, eventFields(event))};`);
  out.push('@end', '');
  // Thin C entry points for an engine that calls through plain C (one per prop setter and command).
  out.push(`// C entry points: one per prop and command, so a C caller reaches the host without the Objective-C runtime's names.`);
  for (const prop of model.props) {
    const type = objcType(prop.type, {nullable: prop.nullable});
    out.push(`NS_INLINE void ${host}Set${upperFirst(prop.name)}(id<${host}> host, ${type} value) { host.${memberName(prop.name)} = value; }`);
  }
  for (const command of model.commands) {
    const params = command.params.map(param => `${objcType(param.type, {nullable: param.nullable})} ${argName(param.name)}`);
    const call = command.params.length ? command.params.map((param, index) => `${index === 0 ? memberName(command.name) : argName(param.name)}:${argName(param.name)}`).join(' ') : memberName(command.name);
    out.push(`NS_INLINE void ${host}${upperFirst(command.name)}(${[`id<${host}> host`, ...params].join(', ')}) { [host ${call}]; }`);
  }
  out.push('', 'NS_ASSUME_NONNULL_END', '');
  return out.join('\n');
}

/** An event's arguments: the payload record's fields (no payload, or an empty one: none). */
function eventFields(event) {
  if (!event.payload || event.payload.k === 'void') return [];
  if (event.payload.k !== 'record') return [{name: 'value', type: event.payload, nullable: false}];
  return event.payload.fields;
}

function iosModule(model) {
  const proto = `${model.name}Module`;
  const events = `${model.name}ModuleEvents`;
  const out = [fileHeader('', model.spec), '', '#import <Foundation/Foundation.h>', '', '#import "AstryxSeamTypes.h"', ...model.imports.map(stem => `#import "${stem}.h"`), '', 'NS_ASSUME_NONNULL_BEGIN', ''];
  for (const type of model.ownTypes.filter(item => item.k === 'enum')) out.push(objcEnum(type), '');
  for (const type of model.ownTypes.filter(item => item.k === 'record')) out.push(objcRecordInterface(type), '');
  if (model.emitters.length) out.push(`@protocol ${events};`, '');
  const line = method => {
    const name = method.name === 'getConstants' ? 'constants' : method.name;
    if (method.ret.type.k === 'promise') {
      const value = method.ret.type.of.k === 'void' ? 'void' : `${objcType(method.ret.type.of, {nullable: method.ret.type.ofNullable})} value`;
      return `- (void)${selector(name, method.params, [{label: 'resolve', type: `void (^)(${value})`, name: 'resolve'}, {label: 'reject', type: 'AstryxSeamReject', name: 'reject'}])};`;
    }
    return `- (${objcType(method.ret.type, {nullable: method.ret.nullable})})${selector(name, method.params)};`;
  };
  out.push(`/** ${model.name}'s methods (platforms: ${model.platforms.join(', ')}). An implementation object adopts it; async results settle once, through resolve or reject. */`, `@protocol ${proto} <NSObject>`);
  for (const method of model.methods.filter(item => !item.optional)) out.push(`/** \`${method.name}\`. */`, line(method));
  if (model.emitters.length) out.push(`/** Where the module sends its events. */`, `@property (nonatomic, weak, nullable) id<${events}> eventSink;`);
  const optional = model.methods.filter(item => item.optional);
  if (optional.length) {
    out.push('@optional');
    for (const method of optional) out.push(`/** \`${method.name}\` (optional in the spec: absent where the platform lacks it). */`, line(method));
  }
  out.push('@end', '');
  if (model.emitters.length) {
    out.push(`/** ${model.name}'s events. The engine implements it. */`, `@protocol ${events} <NSObject>`);
    for (const emitter of model.emitters) out.push(`- (void)${selector(emitter.name, eventFields(emitter))};`);
    out.push('@end', '');
  }
  out.push('NS_ASSUME_NONNULL_END', '');
  return out.join('\n');
}

function iosImplementation(model, header) {
  const records = model.ownTypes.filter(item => item.k === 'record');
  if (!records.length) return null;
  return [fileHeader('', model.spec), '', `#import "${header}"`, '', 'NS_ASSUME_NONNULL_BEGIN', '', ...records.map(objcRecordImplementation).flatMap(block => [block, '']), 'NS_ASSUME_NONNULL_END', ''].join('\n');
}

const IOS_TYPES = `// Copyright (c) Meta Platforms, Inc. and affiliates.

// GENERATED by ${GENERATOR}. Do not edit; run \`npm run generate\`.
// The engine-neutral native seam's shared types: see platform/seam/README.md.

#import <Foundation/Foundation.h>

NS_ASSUME_NONNULL_BEGIN

/** A colour that may be unset: 0xRRGGBBAA in \`rgba\` when \`present\`. */
typedef struct AstryxSeamOptionalColor {
  BOOL present;
  uint32_t rgba;
} AstryxSeamOptionalColor;

/** An unset colour. */
NS_INLINE AstryxSeamOptionalColor AstryxSeamColorUnset(void) {
  AstryxSeamOptionalColor color = {NO, 0};
  return color;
}

/** A set colour. */
NS_INLINE AstryxSeamOptionalColor AstryxSeamColorMake(uint32_t rgba) {
  AstryxSeamOptionalColor color = {YES, rgba};
  return color;
}

/** Whether two optional colours are the same (both unset, or both set to one value). */
NS_INLINE BOOL AstryxSeamOptionalColorEqual(AstryxSeamOptionalColor a, AstryxSeamOptionalColor b) {
  return a.present == b.present && (!a.present || a.rgba == b.rgba);
}

/** An async method's failure: a stable code and a message. Called at most once, and never after resolve. */
typedef void (^AstryxSeamReject)(NSString *code, NSString *message);

NS_ASSUME_NONNULL_END
`;

const IOS_COLOR = `// Copyright (c) Meta Platforms, Inc. and affiliates.

// GENERATED by ${GENERATOR}. Do not edit; run \`npm run generate\`.
// The engine-neutral native seam's colours in UIKit: see platform/seam/README.md.

#import <UIKit/UIKit.h>

#import "AstryxSeamTypes.h"

NS_ASSUME_NONNULL_BEGIN

/** A seam colour (0xRRGGBBAA) as a UIColor in the sRGB space. */
NS_INLINE UIColor *AstryxSeamUIColor(uint32_t rgba) {
  return [UIColor colorWithRed:((rgba >> 24) & 0xFF) / 255.0 green:((rgba >> 16) & 0xFF) / 255.0 blue:((rgba >> 8) & 0xFF) / 255.0 alpha:(rgba & 0xFF) / 255.0];
}

/** An optional seam colour as a UIColor; nil when unset. */
NS_INLINE UIColor *_Nullable AstryxSeamOptionalUIColor(AstryxSeamOptionalColor color) {
  return color.present ? AstryxSeamUIColor(color.rgba) : nil;
}

/** A UIColor as a seam colour, resolved for \`traits\` (nil: the current trait collection), each channel rounded to 8 bits. */
NS_INLINE uint32_t AstryxSeamRGBAFromUIColor(UIColor *color, UITraitCollection *_Nullable traits) {
  UIColor *resolved = traits ? [color resolvedColorWithTraitCollection:(UITraitCollection *)traits] : color;
  CGFloat r = 0, g = 0, b = 0, a = 0;
  if (![resolved getRed:&r green:&g blue:&b alpha:&a]) return 0;
  uint32_t (^channel)(CGFloat) = ^uint32_t(CGFloat value) {
    CGFloat clamped = value < 0 ? 0 : value > 1 ? 1 : value;
    return (uint32_t)(clamped * 255.0 + 0.5);
  };
  return (channel(r) << 24) | (channel(g) << 16) | (channel(b) << 8) | channel(a);
}

NS_ASSUME_NONNULL_END
`;

// ---- Kotlin ----

function ktType(type, nullable = false) {
  const q = nullable ? '?' : '';
  switch (type.k) {
    case 'bool':
      return `Boolean${q}`;
    case 'int32':
      return `Int${q}`;
    case 'double':
      return `Double${q}`;
    case 'color':
      return `Int${q}`;
    case 'string':
      return `String${q}`;
    case 'enum':
    case 'record':
      return `${type.name}${q}`;
    case 'array':
      return `List<${ktType(type.of, type.ofNullable)}>${q}`;
    case 'untyped':
      return `Map<String, Any?>${q}`;
    case 'mixed':
      return 'Any?';
    case 'callback':
      return `(${type.params.map(param => ktType(param.type, param.nullable)).join(', ')}) -> Unit`;
    case 'void':
      return 'Unit';
    default:
      throw new Error(`no Kotlin type for ${type.k}`);
  }
}

const ktEnumCase = value => (value === '' ? 'DEFAULT' : `${/^[0-9]/.test(value) ? 'VALUE_' : ''}${pascal(value).replace(/([a-z0-9])([A-Z])/g, '$1_$2').toUpperCase() || 'DEFAULT'}`);

function ktEnum(type) {
  return [
    `/** The spec's string union: ${type.values.map(value => `'${value}'`).join(', ')}. */`,
    `public enum class ${type.name}(public val wire: String) {`,
    type.values.map(value => `  ${ktEnumCase(value)}(${JSON.stringify(value)})`).join(',\n') + ';',
    '',
    '  public companion object {',
    '    /** The case for a spec string; the first case for any other string. */',
    `    public fun fromWire(wire: String?): ${type.name} = values().firstOrNull { it.wire == wire } ?: values()[0]`,
    '  }',
    '}',
  ].join('\n');
}

function ktRecord(type) {
  if (!type.fields.length) return `/** A value record with no fields. */\npublic class ${type.name}`;
  const fields = type.fields.map(field => {
    const doc = ktDoc(field);
    const fallback = field.nullable ? ' = null' : '';
    return `${doc ? `  /** ${doc} */\n` : ''}  public val ${kt(fieldName(field.name))}: ${ktType(field.type, field.nullable)}${fallback},`;
  });
  return [`/** A value record (immutable). */`, `public data class ${type.name}(`, ...fields, ')'].join('\n');
}

const ktDoc = item => {
  const parts = [];
  if (item.default !== undefined) parts.push(`Default: ${typeof item.default === 'string' ? `'${item.default}'` : item.default}.`);
  if (item.type.k === 'color') parts.push(item.nullable ? 'Colour as 0xRRGGBBAA bits; null when unset.' : 'Colour as 0xRRGGBBAA bits.');
  if (item.type.k === 'untyped') parts.push('The spec declares no shape.');
  return parts.join(' ');
};

const ktParams = params => params.map(param => `${kt(argName(param.name))}: ${ktType(param.type, param.nullable)}`).join(', ');

function androidView(model) {
  const host = `${model.name}Host`;
  const events = `${model.name}Events`;
  const out = [fileHeader('', model.spec), '', `package ${ANDROID_PACKAGE}`, ''];
  for (const type of model.ownTypes.filter(item => item.k === 'enum')) out.push(ktEnum(type), '');
  for (const type of model.ownTypes.filter(item => item.k === 'record')) out.push(ktRecord(type), '');
  out.push(`/** ${model.name}'s props and commands (platforms: ${model.platforms.join(', ')}). The view adopts it; the engine sets only changed props, then calls didUpdateProps. */`, `public interface ${host} {`);
  for (const prop of model.props) {
    const doc = ktDoc(prop);
    out.push(`  /** \`${prop.name}\`.${doc ? ` ${doc}` : ''} */`, `  public var ${kt(memberName(prop.name))}: ${ktType(prop.type, prop.nullable)}`);
  }
  if (model.events.length) out.push('  /** Where the view sends its events; the engine sets it before the first prop. */', `  public var eventSink: ${events}?`);
  for (const command of model.commands) out.push(`  /** Command \`${command.name}\`. */`, `  public fun ${kt(memberName(command.name))}(${ktParams(command.params)})`);
  out.push('  /** Called once after a batch of changed props (an update), so grouped props apply once. */', '  public fun didUpdateProps() {}', '}', '');
  out.push(`/** ${model.name}'s events: one method per event, the payload's fields as arguments. The engine implements it. */`, `public interface ${events} {`);
  for (const event of model.events) out.push(`  public fun ${kt(event.name)}(${ktParams(eventFields(event))})`);
  out.push('}', '');
  return out.join('\n');
}

function androidModule(model) {
  const proto = `${model.name}Module`;
  const events = `${model.name}ModuleEvents`;
  const out = [fileHeader('', model.spec), '', `package ${ANDROID_PACKAGE}`, ''];
  for (const type of model.ownTypes.filter(item => item.k === 'enum')) out.push(ktEnum(type), '');
  for (const type of model.ownTypes.filter(item => item.k === 'record')) out.push(ktRecord(type), '');
  out.push(`/** ${model.name}'s methods (platforms: ${model.platforms.join(', ')}). Async results settle once, through the promise. */`, `public interface ${proto} {`);
  for (const method of model.methods) {
    const name = method.name === 'getConstants' ? 'constants' : method.name;
    const promise = method.ret.type.k === 'promise';
    const params = [...method.params.map(param => `${kt(argName(param.name))}: ${ktType(param.type, param.nullable)}`), ...(promise ? [`promise: AstryxSeamPromise<${ktType(method.ret.type.of, method.ret.type.ofNullable)}>`] : [])].join(', ');
    const ret = promise ? '' : `: ${ktType(method.ret.type, method.ret.nullable)}`;
    out.push(`  /** \`${method.name}\`${method.optional ? ' (optional in the spec: the default reports it unsupported)' : ''}. */`);
    if (method.optional) out.push(`  public fun ${kt(name)}(${params})${ret} {`, `    throw UnsupportedOperationException("${model.name}.${method.name} is not implemented on this platform")`, '  }');
    else out.push(`  public fun ${kt(name)}(${params})${ret}`);
  }
  if (model.emitters.length) out.push('  /** Where the module sends its events. */', `  public var eventSink: ${events}?`);
  out.push('}', '');
  if (model.emitters.length) {
    out.push(`/** ${model.name}'s events. The engine implements it. */`, `public interface ${events} {`);
    for (const emitter of model.emitters) out.push(`  public fun ${kt(emitter.name)}(${ktParams(eventFields(emitter))})`);
    out.push('}', '');
  }
  return out.join('\n');
}

const ANDROID_TYPES = `// Copyright (c) Meta Platforms, Inc. and affiliates.

// GENERATED by ${GENERATOR}. Do not edit; run \`npm run generate\`.
// The engine-neutral native seam's shared types: see platform/seam/README.md.

package ${ANDROID_PACKAGE}

/** An async method's result: settle once, with resolve or reject. */
public interface AstryxSeamPromise<in T> {
  public fun resolve(value: T)

  /** A stable code and a message. */
  public fun reject(code: String, message: String)
}

/** Colours cross the seam as 0xRRGGBBAA bits in an Int. */
public object AstryxSeamColor {
  /** 0xRRGGBBAA → Android's 0xAARRGGBB. */
  public fun toArgb(rgba: Int): Int = (rgba ushr 8) or (rgba shl 24)

  /** Android's 0xAARRGGBB → 0xRRGGBBAA. */
  public fun fromArgb(argb: Int): Int = (argb shl 8) or (argb ushr 24)
}
`;

// ---- The whole seam ----

/** Every seam model for the package at `root`, from the spec files the contracts generator walks. */
export function models(root, specFiles) {
  const registry = new Map();
  const out = [];
  for (const file of specFiles) {
    const relative = path.relative(root, file).split(path.sep).join('/');
    const model = seamOf(relative, fs.readFileSync(file, 'utf8'), registry);
    if (model) out.push(model);
  }
  return assemble(out);
}

/**
 * Settles reach and ownership over a list of models (in spec order): each model's `types` (what its members reach),
 * `ownTypes` (what its header declares) and `imports` (the other seam headers it needs).
 */
export function assemble(out) {
  // A named type belongs to the first contract (in spec order) whose members reach it: that contract's header declares
  // it, and another contract reaching it imports that header. An event's payload record is not reached by itself (its
  // fields are the event method's arguments).
  const owners = new Map();
  for (const model of out) {
    model.stem = model.kind === 'view' ? `${model.name}Host` : `${model.name}Module`;
    model.types = reachable(model);
    for (const type of model.types) if (!owners.has(type)) owners.set(type, model.stem);
  }
  for (const model of out) {
    model.ownTypes = model.types.filter(type => owners.get(type) === model.stem);
    model.imports = [...new Set(model.types.filter(type => owners.get(type) !== model.stem).map(type => owners.get(type)))].sort();
  }
  return out;
}

/** The named types a model's members reach, in first-reach order (a record's field types before the record). */
export function reachable(model) {
  const seen = [];
  const visit = type => {
    if (!type) return;
    if (type.k === 'array') return visit(type.of);
    if (type.k === 'promise') return visit(type.of);
    if (type.k === 'callback') return type.params.forEach(param => visit(param.type));
    if (type.k === 'record' || type.k === 'enum') {
      if (seen.includes(type)) return;
      if (type.k === 'record') type.fields.forEach(field => visit(field.type));
      if (!seen.includes(type)) seen.push(type);
    }
  };
  if (model.kind === 'view') {
    model.props.forEach(prop => visit(prop.type));
    model.commands.forEach(command => command.params.forEach(param => visit(param.type)));
    model.events.forEach(event => eventFields(event).forEach(field => visit(field.type)));
  } else {
    model.methods.forEach(method => {
      method.params.forEach(param => visit(param.type));
      visit(method.ret.type);
    });
    model.emitters.forEach(emitter => eventFields(emitter).forEach(field => visit(field.type)));
  }
  return seen;
}

/** The generated files `{relativePath: content}` for the given models. */
export function render(seam) {
  const files = {};
  files[`${IOS_DIR}/AstryxSeamTypes.h`] = IOS_TYPES;
  files[`${IOS_DIR}/AstryxSeamColor.h`] = IOS_COLOR;
  files[`${ANDROID_DIR}/AstryxSeamTypes.kt`] = ANDROID_TYPES;
  const umbrella = [];
  for (const model of seam) {
    const stem = model.kind === 'view' ? `${model.name}Host` : `${model.name}Module`;
    const header = `${stem}.h`;
    files[`${IOS_DIR}/${header}`] = model.kind === 'view' ? iosView(model) : iosModule(model);
    const implementation = iosImplementation(model, header);
    if (implementation) files[`${IOS_DIR}/${stem}.m`] = implementation;
    files[`${ANDROID_DIR}/${stem}.kt`] = model.kind === 'view' ? androidView(model) : androidModule(model);
    umbrella.push(header);
  }
  files[`${IOS_DIR}/AstryxSeam.h`] = [
    `// Copyright (c) Meta Platforms, Inc. and affiliates.`,
    '',
    `// GENERATED by ${GENERATOR}. Do not edit; run \`npm run generate\`.`,
    '// Every seam protocol of the native platform: see platform/seam/README.md.',
    '',
    '#import "AstryxSeamTypes.h"',
    '#import "AstryxSeamColor.h"',
    ...umbrella.sort().map(header => `#import "${header}"`),
    '',
  ].join('\n');
  return files;
}

export const PUBLIC_API = 'platform/android/api/public-api.txt';
const PUBLIC_API_REASON = 'native seam, generated from the specs (platform/seam/README.md): the typed interface an engine binds';

/**
 * The public symbols of one generated Kotlin source, as the module's API scanner (PublicApiSurface, its
 * `<kind> <qualified name>` lines) reads them: top-level types, their members, an enum's header property, its companion.
 */
export function kotlinSymbols(text) {
  const out = [];
  let top = null;
  let companion = false;
  for (const line of text.split('\n')) {
    if (!line.trim() || /^\s*(?:\/\/|\/\*|\*)/.test(line)) continue;
    let match = /^public (?:(data|enum) )?(class|interface|object) (\w+)/.exec(line);
    if (match) {
      top = match[3];
      companion = false;
      out.push(`${match[1] === 'enum' ? 'enum' : match[2]} ${ANDROID_PACKAGE}.${top}`);
      const header = /^[^(]*\(public val (\w+)/.exec(line);
      if (header) out.push(`val ${ANDROID_PACKAGE}.${top}.${header[1]}`);
      continue;
    }
    if (/^  public companion object\b/.test(line)) {
      companion = true;
      out.push(`object ${ANDROID_PACKAGE}.${top}.Companion`);
      continue;
    }
    match = /^(  |    )public (fun|val|var) (`[^`]+`|\w+)/.exec(line);
    if (match) out.push(`${match[2]} ${ANDROID_PACKAGE}.${top}.${match[1].length === 4 && companion ? 'Companion.' : ''}${match[3]}`);
  }
  return out;
}

/** The module's public API record with exactly `symbols` as its seam lines (every other line kept, all sorted). */
export function publicApiWithSeam(text, symbols) {
  const lines = text.split('\n');
  let first = lines.findIndex(line => line.trim() && !line.startsWith('#'));
  if (first < 0) first = lines.length;
  const header = lines.slice(0, first).join('\n');
  const entries = new Map();
  for (const line of lines.slice(first)) {
    if (!line.trim()) continue;
    const symbol = line.split('#')[0].trim();
    if (symbol.includes(` ${ANDROID_PACKAGE}.`)) continue;
    entries.set(symbol, line.includes('#') ? line.slice(line.indexOf('#') + 1).trim() : '');
  }
  // The hand-kept lines keep their order; each seam line goes before the first hand-kept line that sorts after it.
  const kept = [...entries.keys()];
  const seam = [...new Set(symbols)].sort();
  const order = [];
  let next = 0;
  for (const symbol of kept) {
    while (next < seam.length && seam[next] < symbol) order.push(seam[next++]);
    order.push(symbol);
  }
  order.push(...seam.slice(next));
  for (const symbol of seam) entries.set(symbol, PUBLIC_API_REASON);
  const body = order.map(symbol => (entries.get(symbol) ? `${symbol}  # ${entries.get(symbol)}` : symbol));
  return `${header}\n${body.join('\n')}\n`;
}

/** The podspec with its `public_headers` list holding exactly the seam headers after the hand-kept entries. */
export function podspecWithSeam(podspec, headers) {
  const match = /public_headers = %w\[([\s\S]*?)\n(\s*)\]/.exec(podspec);
  if (!match) throw new Error(`${PODSPEC}: no public_headers = %w[…] list`);
  const indent = /\n(\s+)\S/.exec(match[1])?.[1] ?? '    ';
  const kept = match[1].split(/\s+/).filter(Boolean).filter(entry => !entry.startsWith(`${IOS_DIR}/`));
  const list = [...kept, ...headers.sort()].map(entry => `${indent}${entry}`).join('\n');
  return podspec.replace(match[0], `public_headers = %w[\n${list}\n${match[2]}]`);
}

/**
 * Writes (or with `check`, compares) the seam for `root`: the generated files, no extra file in the two generated
 * folders, and the podspec's public header list. Returns the problems found in check mode ([] when current).
 */
export function syncSeam(root, specFiles, {check = false} = {}) {
  const files = render(models(root, specFiles));
  const problems = [];
  for (const dir of [IOS_DIR, ANDROID_DIR]) {
    const full = path.join(root, dir);
    const present = fs.existsSync(full) ? fs.readdirSync(full).filter(name => !name.startsWith('.')) : [];
    for (const name of present) {
      const relative = `${dir}/${name}`;
      if (files[relative] !== undefined) continue;
      if (check) problems.push(`${relative} is not generated (a stale seam file: run npm run generate)`);
      else fs.rmSync(path.join(root, relative));
    }
  }
  for (const [relative, content] of Object.entries(files)) {
    const full = path.join(root, relative);
    const current = fs.existsSync(full) ? fs.readFileSync(full, 'utf8') : null;
    if (current === content) continue;
    if (check) problems.push(`${relative} is ${current === null ? 'missing' : 'out of date'} (run npm run generate)`);
    else {
      fs.mkdirSync(path.dirname(full), {recursive: true});
      fs.writeFileSync(full, content);
    }
  }
  const podspecFile = path.join(root, PODSPEC);
  if (fs.existsSync(podspecFile)) {
    const podspec = fs.readFileSync(podspecFile, 'utf8');
    const headers = Object.keys(files).filter(file => file.startsWith(`${IOS_DIR}/`) && file.endsWith('.h'));
    const wanted = podspecWithSeam(podspec, headers);
    if (wanted !== podspec) {
      if (check) problems.push(`${PODSPEC}: public_headers does not list the seam headers (run npm run generate)`);
      else fs.writeFileSync(podspecFile, wanted);
    }
  }
  const apiFile = path.join(root, PUBLIC_API);
  if (fs.existsSync(apiFile)) {
    const api = fs.readFileSync(apiFile, 'utf8');
    const symbols = Object.entries(files).filter(([file]) => file.startsWith(`${ANDROID_DIR}/`)).flatMap(([, content]) => kotlinSymbols(content));
    const wanted = publicApiWithSeam(api, symbols);
    if (wanted !== api) {
      if (check) problems.push(`${PUBLIC_API} does not list the seam's public Kotlin API (run npm run generate)`);
      else fs.writeFileSync(apiFile, wanted);
    }
  }
  return {problems, count: Object.keys(files).length};
}

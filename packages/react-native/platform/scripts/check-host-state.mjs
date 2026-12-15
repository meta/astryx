#!/usr/bin/env node
// Copyright (c) Meta Platforms, Inc. and affiliates.

// Rule H1 — process-wide state in the natives is declared, scoped and listed. Two React Native hosts share one process
// when the host app runs a Preview project (the app's runtime beside the project's), so anything a native keeps
// outside its own instance — a static variable, a singleton, a Kotlin `object` or `companion object` member, a Java
// static field — is shared by every host at once. Each such place must be keyed by the host (its namespace or its
// ReactContext), be a single slot that checks who owns it, or be process-wide by nature (the window, the device, an OS
// table), and it must say so in scripts/host-state.json: the file, the symbol and its scope. An unlisted mutable static
// fails this check; so does a listed one that is gone (the list stays true). The README's "Two hosts, one process"
// section (under "Preview boundary") is the rule in prose. Run by `npm run platform:check:host-state` (platform:verify).
//
//   Scopes: `per-namespace` (keyed by the runtime namespace), `per-host` (keyed by the host's ReactContext or its
//   namespace resolved from a view), `one-slot` (one at a time for the process, with an owner check), `process` (one
//   per process by nature; the reason says why no host's data crosses), `once` (written once: a log flag, an
//   installed-hook flag), `test-only` (an override tests set).
//
// What is detected (and what is not): iOS — every `static` variable that is not `const`, not a function, not the
// `dispatch_once_t` of a memo, and not an immutable-typed memo (a `static NSDictionary *table` + `dispatch_once`), plus
// every singleton accessor (`+ (…)shared`); Swift — a `static var`, a `static let` of a mutable reference type, and a
// top-level `var`; Android — a `var`, a `lateinit var`, a `@Volatile` member or a `val` holding a mutable object (by
// its initializer or declared type: a mutable collection, an array, an atomic, a flow; or a class of this module with
// mutable members, transitively) declared directly inside an `object` or `companion object`, a top-level one of those,
// and a Java `static` field that is not a `final` primitive or String. Instance members are not state the hosts share,
// and are not detected. Self-test: scripts/check-host-state.test.mjs (`npm run platform:test:scripts`).
//
// Known gaps (by construction; the README's "Two hosts, one process" names the audit that covers them):
// - React Native's own core modules a project runtime is served (`ui`: Appearance, StatusBarManager, DevSettings,
//   PlatformConstants, I18nManager, AlertManager, LinkingManager, …) keep their process-wide state in React Native,
//   outside these sources: which of them the Preview package scopes per project (I18nManager, AlertManager,
//   LinkingManager, ActionSheetManager, DialogManagerAndroid, PlatformConstants, the image loaders, WebSocket) and
//   which stay React Native's one-per-process (Appearance's colour scheme, StatusBarManager, DevSettings) is the
//   policy table's business (AstryxPreviewPolicy.mm, AstryxProjectModules.mm; Android AstryxProjectModules.kt).
// - State an immutable-typed memo reaches through (a `static NSDictionary *` whose values are mutable objects) is not
//   seen; none exists today. Likewise a Kotlin `val` typed as an interface whose implementation is mutable, a
//   `by lazy` whose body spans lines, a `val` of a function type closing over a `var`, or a `val` of a third-party
//   mutable class whose simple name is not on the initializer list: the holder's class is found only when the
//   declaration names it and the name is known (none of these shapes exists at an object or top level today).
// - Scope correctness is the reviewer's: the check proves every declaration is listed and reasoned, not that the
//   reason holds.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const PLATFORM_ROOT = path.resolve(here, '..');
const LIST_PATH = path.join(here, 'host-state.json');
const SCOPES = new Set(['per-namespace', 'per-host', 'one-slot', 'process', 'once', 'test-only']);

const SKIP_DIRS = new Set(['node_modules', 'build', '.cxx', 'Tests', 'tests', 'test']);

function* walk(dir) {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full);
    else yield full;
  }
}

/** The declared name of a variable declaration line: the last identifier before `=`, `;` or `[`. */
function declaredName(declaration) {
  const head = declaration.split(/[=;[]/)[0];
  const identifiers = head.match(/[A-Za-z_]\w*/g) || [];
  return identifiers.length > 0 ? identifiers[identifiers.length - 1] : null;
}

// iOS: types a memo may hold without being shared mutable state (written once under dispatch_once, never changed).
const IMMUTABLE_MEMO_TYPES =
    /\b(NSDictionary|NSSet|NSArray|NSOrderedSet|NSString|NSRegularExpression|NSCharacterSet|NSNumber|NSURL|NSData|os_log_t|dispatch_queue_t|BOOL|NSInteger|NSUInteger|CGFloat|double|int|CGColorSpaceRef|NSURLSession|UIImage|UIColor|Class|SEL|NSTimeZone|NSLocale|NSDateFormatter|NSNumberFormatter)\b/;

function detectIOS(file, text) {
  const found = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const stripped = line.trim();
    if (stripped.startsWith('//') || stripped.startsWith('*') || stripped.startsWith('/*')) continue;
    // Singleton accessors: a class method returning the one instance.
    const singleton = stripped.match(/^\+\s*\(\s*(?:instancetype|id|[A-Za-z_]\w*\s*\*)\s*\)\s*(shared\w*|default\w*|instance\w*|global\w*)\b(?!.*;)/);
    if (singleton) {
      found.push({file, line: i + 1, symbol: `+${singleton[1]}`, kind: 'singleton', text: stripped});
      continue;
    }
    const isStatic = /^\s*static\s+/.test(line);
    if (!isStatic) continue;
    const declaration = stripped.replace(/^static\s+/, '');
    if (/^(const\b|inline\b|constexpr\b)/.test(declaration)) continue;
    if (/\*\s*const\b|\bconst\s+\w+\s*\*|^const\b/.test(declaration)) continue; // `NSString *const x`, `const auto`
    if (/\bdispatch_once_t\b/.test(declaration)) continue;
    // A function definition or prototype: the first `(` is not a block's `(^` and follows the function's name.
    const beforeInit = declaration.split('=')[0];
    const paren = beforeInit.indexOf('(');
    if (paren >= 0 && beforeInit[paren + 1] !== '^' && /[A-Za-z_]\w*\s*$/.test(beforeInit.slice(0, paren))) continue;
    const name = declaredName(declaration);
    if (!name) continue;
    // The memo idiom: a `static dispatch_once_t` follows within the next few declarations, or the declaration carries
    // its own initialiser (`static CGColorSpaceRef space = …;`); immutable-typed memos are not shared mutable state.
    // (An own initialiser counts as a memo only for a CoreFoundation object created once, `static CGColorSpaceRef space =
    // CGColorSpaceCreateWithName(…)`; a scalar with an initial value is a counter or a flag.)
    let memo = /Ref\b[^=]*=\s*\w+\(/.test(declaration);
    for (let j = i + 1; j <= i + 3 && j < lines.length && !memo; j++) {
      const later = lines[j].trim();
      if (/^static\s+dispatch_once_t\b/.test(later)) memo = true;
      else if (!/^static\s+/.test(later)) break;
    }
    const mutableType = /\b(NSMutable\w*|NSHashTable|NSMapTable|NSPointerArray|NSCache|std::(?:unordered_)?(?:map|set|vector))\b|__weak\b/.test(declaration);
    if (memo && !mutableType && IMMUTABLE_MEMO_TYPES.test(declaration)) continue;
    // The instance variable of a singleton accessor reported just above (`+ (…)shared { static X *shared; …`): the
    // accessor's entry covers it.
    if (memo && (lines[i - 1] || '').trim() === '{' && /^\+\s*\(/.test((lines[i - 2] || '').trim())) continue;
    found.push({file, line: i + 1, symbol: name, kind: 'static', text: stripped});
  }
  return found;
}

// Android (Kotlin): mutable members declared directly inside `object` / `companion object` blocks, and at top level.
// A `val` counts when it holds a mutable object: by its initializer (a mutable collection, an atomic, a flow, an array),
// by its declared type, or because its type is a class of this module with mutable members (a holder such as a request
// table with an `ArrayList` inside) — the object is shared whether or not the reference is reassigned.
const KOTLIN_MUTABLE_INIT =
    /=\s*(?:mutable(?:Map|List|Set|StateMap|StateListOf)Of|hashMapOf|hashSetOf|linkedMapOf|linkedSetOf|arrayListOf|sortedMapOf|sortedSetOf|arrayOf|arrayOfNulls|(?:Int|Long|Byte|Short|Char|Boolean|Float|Double)Array|Array|HashMap|LinkedHashMap|WeakHashMap|ConcurrentHashMap|IdentityHashMap|TreeMap|HashSet|LinkedHashSet|TreeSet|ArrayList|ArrayDeque|LinkedList|PriorityQueue|CopyOnWrite\w+|SparseArray|LongSparseArray|SparseIntArray|SparseBooleanArray|ArrayMap|ArraySet|LruCache|Atomic\w+|StringBuilder|java\.util\.(?:WeakHashMap|HashMap|Collections|ArrayList|LinkedHashMap|IdentityHashMap|TreeMap|HashSet|ArrayDeque|concurrent\.\w+)|java\.util\.concurrent\.atomic\.\w+|Collections\.(?:synchronized\w*|newSetFromMap)|MutableStateFlow|MutableSharedFlow|MutableLiveData|mutableStateOf|mutableIntStateOf)\b/;
// The same classes named as a declared type (`val x: MutableList<String>`, `val x: AtomicInteger`).
const KOTLIN_MUTABLE_TYPE =
    /^(?:Mutable\w+|HashMap|LinkedHashMap|WeakHashMap|ConcurrentHashMap|IdentityHashMap|TreeMap|HashSet|LinkedHashSet|TreeSet|ArrayList|ArrayDeque|LinkedList|PriorityQueue|CopyOnWrite\w+|SparseArray|LongSparseArray|SparseIntArray|SparseBooleanArray|ArrayMap|ArraySet|LruCache|Atomic\w+|StringBuilder|(?:Int|Long|Byte|Short|Char|Boolean|Float|Double)?Array|MutableStateFlow|MutableSharedFlow|MutableLiveData|MutableState|java\.util\.(?:WeakHashMap|HashMap|ArrayList|LinkedHashMap|IdentityHashMap|TreeMap|HashSet|ArrayDeque)|java\.util\.concurrent\.\w+)$/;

/** The declared type of a Kotlin property line (`val x: Foo<Bar>? = …` → `Foo`), or null. */
function kotlinDeclaredType(stripped) {
  const m = stripped.match(/^(?:(?:@\w+(?:\([^)]*\))?\s+)*)(?:(?:private|internal|public|protected|override|open|final|lateinit)\s+)*(?:var|val)\s+[A-Za-z_]\w*\s*:\s*([A-Za-z_][\w.]*)/);
  return m ? m[1] : null;
}

/** The class a Kotlin property line constructs (`val x = Foo(…)`, `val x = Foo<Bar>(…)`, `by lazy { Foo(…) }`), or null. */
function kotlinConstructedType(stripped) {
  const m = stripped.match(/(?:=|by\s+lazy\s*\{)\s*([A-Z][\w.]*)\s*(?:<[^>]*>)?\s*\(/);
  return m ? m[1] : null;
}

/** Whether a Kotlin property line holds a mutable object, given the module's mutable classes. */
function kotlinPropertyIsMutable(stripped, keyword, mutableClasses) {
  if (keyword !== 'val') return true; // var, lateinit var
  if (/@Volatile\b/.test(stripped)) return true;
  if (KOTLIN_MUTABLE_INIT.test(stripped)) return true;
  const declared = kotlinDeclaredType(stripped);
  if (declared != null && (KOTLIN_MUTABLE_TYPE.test(declared) || mutableClasses.has(declared.split('.').pop()))) return true;
  const constructed = kotlinConstructedType(stripped);
  if (constructed != null && (KOTLIN_MUTABLE_TYPE.test(constructed) || mutableClasses.has(constructed.split('.').pop()))) return true;
  return false;
}

/** A Kotlin property line's keyword and name, or null (functions, parameters and locals are not matched). */
function kotlinProperty(stripped) {
  if (stripped.startsWith('*') || stripped.startsWith('/*') || /^(?:(?:override|private|internal|public|protected|open|inline|suspend)\s+)*fun\b/.test(stripped)) return null;
  const member = stripped.match(/^(?:(?:@\w+(?:\([^)]*\))?\s+)*)(?:(?:private|internal|public|protected|override|open|final)\s+)*(lateinit\s+var|var|val)\s+([A-Za-z_]\w*)/);
  return member ? {keyword: member[1], name: member[2]} : null;
}

/**
 * The classes of the module (every .kt file) that have mutable state — a `var` member or constructor parameter, or a
 * `val` holding a mutable object, transitively through other module classes — by simple name. `object`s are not
 * classes here (their members are reported directly). Heuristic: brace depth tracks the class body; a class whose
 * name repeats across files is mutable if any declaration is.
 */
export function collectKotlinMutableClasses(texts) {
  const members = new Map(); // class -> [{keyword, stripped}]
  const classOpen = /^(?:(?:@\w+(?:\([^)]*\))?\s+)*)(?:(?:private|internal|public|protected|abstract|open|sealed|data|inner|enum|final|value)\s+)*class\s+([A-Z]\w*)/;
  for (const text of texts) {
    const lines = text.split('\n');
    let depth = 0;
    const stack = []; // {depth, name}
    let pendingHeader = null; // a class header whose `{` has not arrived (constructor params may span lines)
    const count = (text, ch) => (text.split(ch).length - 1);
    for (const raw of lines) {
      const line = kotlinCode(raw);
      const stripped = line.trim();
      const open = pendingHeader == null ? stripped.match(classOpen) : null;
      if (open) {
        pendingHeader = {name: open[1], depth, header: stripped};
        if (!members.has(open[1])) members.set(open[1], []);
      } else if (pendingHeader != null) {
        pendingHeader.header += ' ' + stripped;
      }
      if (pendingHeader != null) {
        // The header is complete once its parentheses balance; a body follows only when it ends with `{`.
        const balanced = count(pendingHeader.header, '(') === count(pendingHeader.header, ')');
        if (balanced) {
          // Constructor parameters: `var` ones are mutable; `val` ones by their type or initializer.
          const params = (pendingHeader.header.match(/\(([^]*)\)/) || [, ''])[1];
          for (const param of params.split(/,(?![^<(]*[>)])/)) {
            const p = param.trim().match(/^(?:(?:@\w+(?:\([^)]*\))?\s+)*)(?:(?:private|internal|public|protected|override)\s+)*(var|val)\s+([A-Za-z_]\w*)(.*)$/);
            if (p) members.get(pendingHeader.name).push({keyword: p[1], stripped: `${p[1]} ${p[2]}${p[3]}`});
          }
          const body = pendingHeader.header.indexOf('{');
          if (body >= 0 && /\}\s*$/.test(pendingHeader.header)) {
            // A one-line body (`class Flags { var on = false }`): its members are on the header line.
            for (const segment of pendingHeader.header.slice(body + 1, pendingHeader.header.lastIndexOf('}')).split(';')) {
              const property = kotlinProperty(segment.trim());
              if (property) members.get(pendingHeader.name).push({keyword: property.keyword, stripped: segment.trim()});
            }
          } else if (body >= 0) {
            stack.push({depth: pendingHeader.depth, name: pendingHeader.name});
          }
          pendingHeader = null;
        }
      } else if (stack.length > 0 && depth === stack[stack.length - 1].depth + 1) {
        const property = kotlinProperty(stripped);
        if (property) members.get(stack[stack.length - 1].name).push({keyword: property.keyword, stripped});
      }
      depth += count(line, '{') - count(line, '}');
      while (stack.length > 0 && depth <= stack[stack.length - 1].depth) stack.pop();
    }
  }
  const mutable = new Set();
  let grew = true;
  while (grew) {
    grew = false;
    for (const [name, list] of members) {
      if (mutable.has(name)) continue;
      if (list.some(({keyword, stripped}) => kotlinPropertyIsMutable(stripped, keyword, mutable))) {
        mutable.add(name);
        grew = true;
      }
    }
  }
  return mutable;
}

/** A Kotlin line with its string and character literals and line comment removed (so their brackets are not counted). */
function kotlinCode(raw) {
  return raw.replace(/"(?:[^"\\]|\\.)*"/g, '""').replace(/'(?:[^'\\]|\\.)'/g, "''").replace(/\/\/.*$/, '');
}

function detectKotlin(file, text, mutableClasses = new Set()) {
  const found = [];
  const lines = text.split('\n');
  let depth = 0;
  let parens = 0; // open parentheses carried across lines: a class or function header's parameters are not members
  const blocks = []; // {depth, kind}
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const line = kotlinCode(raw);
    const stripped = line.trim();
    const opensObject = /^(?:(?:private|internal|public|protected)\s+)?(?:companion\s+object\b|object\s+[A-Za-z_]\w*)/.test(stripped) && stripped.endsWith('{');
    if (opensObject) blocks.push({depth, kind: stripped.split('{')[0].trim()});
    const inObject = blocks.length > 0 && depth === blocks[blocks.length - 1].depth + 1;
    const topLevel = depth === 0 && blocks.length === 0;
    if ((inObject || topLevel) && parens === 0) {
      const property = kotlinProperty(stripped);
      if (property && kotlinPropertyIsMutable(stripped, property.keyword, mutableClasses)) {
        found.push({file, line: i + 1, symbol: property.name, kind: inObject ? blocks[blocks.length - 1].kind : 'top-level', text: stripped.slice(0, 140)});
      }
    }
    // Comment lines count nothing; a line that opens or closes a block ends any header before it.
    const comment = stripped.startsWith('*') || stripped.startsWith('/*');
    if (!comment) parens = Math.max(0, parens + (line.match(/\(/g) || []).length - (line.match(/\)/g) || []).length);
    if (/[{}]\s*$/.test(stripped)) parens = 0;
    depth += (line.match(/\{/g) || []).length - (line.match(/\}/g) || []).length;
    while (blocks.length > 0 && depth <= blocks[blocks.length - 1].depth) blocks.pop();
  }
  return found;
}

// Android (Java): static fields that are not `final` primitives or Strings.
function detectJava(file, text) {
  const found = [];
  const lines = text.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const stripped = lines[i].trim();
    if (stripped.startsWith('//') || stripped.startsWith('*') || stripped.startsWith('/*')) continue;
    const field = stripped.match(/^(?:(?:private|public|protected)\s+)?static\s+(final\s+)?([\w<>,\s[\]?.]+?)\s+([A-Za-z_]\w*)\s*(=|;)/);
    if (!field) continue;
    const [, isFinal, type, name] = field;
    if (isFinal && /^(String|int|long|boolean|double|float|char|byte|short)(\[\])?$/.test(type.trim())) continue;
    if (/\(/.test(stripped.split(/[=;]/)[0])) continue; // a method
    found.push({file, line: i + 1, symbol: name, kind: 'java-static', text: stripped.slice(0, 140)});
  }
  return found;
}

// Swift: `static var` anywhere, `static let` of a mutable reference type, and a top-level `var` (depth 0).
const SWIFT_MUTABLE_INIT = /=\s*(?:NS(?:Mutable\w+|Cache|HashTable|MapTable|PointerArray)|\[[^\]]*\]\(\)|\[:\]|\[\]|Dictionary<|Array<|Set<)/;

function detectSwift(file, text) {
  const found = [];
  const lines = text.split('\n');
  let depth = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].replace(/\/\/.*$/, '');
    const stripped = line.trim();
    const member = stripped.match(/^(?:(?:private|fileprivate|internal|public|open)(?:\(set\))?\s+)*(?:(?:@\w+\s+)*)(static\s+(?:var|let)|var)\s+([A-Za-z_]\w*)/);
    if (member) {
      const [, keyword, name] = member;
      const isStatic = keyword.startsWith('static');
      const mutable = keyword === 'static var' || (keyword === 'static let' && SWIFT_MUTABLE_INIT.test(stripped)) || (!isStatic && depth === 0);
      if (mutable && (isStatic || depth === 0)) found.push({file, line: i + 1, symbol: name, kind: isStatic ? 'swift-static' : 'swift-top-level', text: stripped.slice(0, 140)});
    }
    depth += (line.match(/\{/g) || []).length - (line.match(/\}/g) || []).length;
  }
  return found;
}

export function detectHostState(root = PLATFORM_ROOT) {
  const found = [];
  const files = [];
  for (const dir of ['ios', 'android/src']) {
    const base = path.join(root, dir);
    if (!fs.existsSync(base)) continue;
    for (const full of walk(base)) files.push(full);
  }
  // The module's mutable Kotlin classes first: a `val` of one of them is shared mutable state wherever it is declared.
  const mutableClasses = collectKotlinMutableClasses(files.filter((f) => f.endsWith('.kt')).map((f) => fs.readFileSync(f, 'utf8')));
  for (const full of files) {
    const rel = path.relative(root, full).split(path.sep).join('/');
    const text = fs.readFileSync(full, 'utf8');
    if (/\.(mm|m|h)$/.test(full)) found.push(...detectIOS(rel, text));
    else if (full.endsWith('.swift')) found.push(...detectSwift(rel, text));
    else if (full.endsWith('.kt')) found.push(...detectKotlin(rel, text, mutableClasses));
    else if (full.endsWith('.java')) found.push(...detectJava(rel, text));
  }
  return found;
}

export function checkHostState(root = PLATFORM_ROOT, listPath = LIST_PATH) {
  const problems = [];
  const list = JSON.parse(fs.readFileSync(listPath, 'utf8'));
  const found = detectHostState(root);
  const counts = new Map(); // "file symbol" -> occurrences found
  for (const item of found) {
    const key = `${item.file} ${item.symbol}`;
    counts.set(key, (counts.get(key) || 0) + 1);
  }
  const listed = new Map();
  for (const entry of list.entries) {
    if (!entry.file || !entry.symbol || !entry.scope || !entry.reason) {
      problems.push(`host-state.json: an entry needs file, symbol, scope and reason: ${JSON.stringify(entry)}`);
      continue;
    }
    if (!SCOPES.has(entry.scope)) problems.push(`host-state.json: ${entry.file} ${entry.symbol}: unknown scope "${entry.scope}" (one of ${[...SCOPES].join(', ')})`);
    const key = `${entry.file} ${entry.symbol}`;
    if (listed.has(key)) problems.push(`host-state.json: ${key} is listed twice`);
    listed.set(key, entry);
    const occurrences = counts.get(key) || 0;
    if (occurrences === 0) problems.push(`host-state.json: ${key} is listed but no longer declared (drop the entry)`);
    else if ((entry.occurrences || 1) !== occurrences) problems.push(`host-state.json: ${key} is declared ${occurrences} time(s) but listed with occurrences ${entry.occurrences || 1}`);
  }
  for (const item of found) {
    const key = `${item.file} ${item.symbol}`;
    if (!listed.has(key)) problems.push(`H1 ${item.file}:${item.line}: process-wide state \`${item.symbol}\` (${item.kind}) has no scripts/host-state.json entry — key it per host (namespace or ReactContext), make it a checked one-slot, or list it with its scope and reason: ${item.text}`);
  }
  return {problems, found};
}

const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  if (process.argv.includes('--list')) {
    for (const item of detectHostState()) console.log(`${item.file}:${item.line}\t${item.symbol}\t${item.kind}\t${item.text}`);
    process.exit(0);
  }
  const {problems, found} = checkHostState();
  if (problems.length > 0) {
    for (const problem of problems) console.error(problem);
    console.error(`check-host-state: ${problems.length} problem(s)`);
    process.exit(1);
  }
  if (!process.argv.includes('--quiet')) console.log(`check-host-state: ${found.length} process-wide declarations, every one listed with its scope`);
}

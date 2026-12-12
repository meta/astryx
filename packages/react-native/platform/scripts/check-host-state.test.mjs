// Copyright (c) Meta Platforms, Inc. and affiliates.

// Self-test of rule H1's scanner (scripts/check-host-state.mjs): what counts as process-wide mutable state in the
// natives, and what does not. Each case writes a small tree under a temporary directory and runs the detector or the
// ledger check over it. `npm run platform:test:scripts`.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {test} from 'node:test';

import {checkHostState, collectKotlinMutableClasses, detectHostState} from './check-host-state.mjs';

const KT = 'android/src/main/java/org/example/';

function tree(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'host-state-'));
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), {recursive: true});
    fs.writeFileSync(path.join(root, rel), text);
  }
  return root;
}

const symbols = (found) => found.map((f) => f.symbol).sort();

test('a val holding a class of the module with mutable members is shared state (a request table with an ArrayList inside)', () => {
  const root = tree({
    [KT + 'StatusBarOwner.kt']: `
/** Requests, newest last. Pure. */
internal class StatusBarRequests {
  private val entries = ArrayList<Pair<Int, String>>()
  fun request(host: Int, style: String) { entries.add(host to style) }
}

internal object StatusBarOwner {
  /** Never reassigned, still one table for every host. */
  private val requests = StatusBarRequests()
  private val typed: StatusBarRequests = StatusBarRequests()
  private val lazyOne by lazy { StatusBarRequests() }
  fun request(host: Int, style: String) = requests.request(host, style)
}
`,
  });
  assert.deepEqual(symbols(detectHostState(root)), ['lazyOne', 'requests', 'typed']);
});

test('a val of an immutable class, an immutable collection or a scalar is not', () => {
  const root = tree({
    [KT + 'Table.kt']: `
internal data class Row(val name: String, val count: Int)
internal class Rule(val pattern: Regex) {
  fun matches(text: String) = pattern.matches(text)
}

internal object Table {
  private val rows = listOf(Row("a", 1))
  private val names = setOf("a", "b")
  private val rule = Rule(Regex("^a"))
  private val row: Row = Row("b", 2)
  private const val LIMIT = 4
  private val zone: java.util.TimeZone = java.util.TimeZone.getTimeZone("UTC")
  fun count() = rows.size + names.size + LIMIT
}
`,
  });
  assert.deepEqual(symbols(detectHostState(root)), []);
});

test('mutable by initializer or by declared type: collections, arrays, atomics, flows; var members in a class make it mutable, transitively', () => {
  const root = tree({
    [KT + 'Holders.kt']: `
internal class Counter(var count: Int)
internal class Wrapper(val counter: Counter)
internal class Flags { var on = false }
internal class Outer { val flags = Flags() }
internal class Plain(val label: String)

object Holders {
  val typedList: MutableList<String> = ArrayList()
  val atomic = AtomicInteger(0)
  val raw = IntArray(6) { 0 }
  val flow = MutableStateFlow(0)
  val concurrent = java.util.concurrent.ConcurrentHashMap<String, String>()
  val wrapper = Wrapper(Counter(0))
  val outer = Outer()
  val plain = Plain("x")
  val labels: List<String> = listOf("a")
}
`,
  });
  assert.deepEqual(symbols(detectHostState(root)), ['atomic', 'concurrent', 'flow', 'outer', 'raw', 'typedList', 'wrapper']);
  const classes = collectKotlinMutableClasses([fs.readFileSync(path.join(root, KT + 'Holders.kt'), 'utf8')]);
  assert.deepEqual([...classes].sort(), ['Counter', 'Flags', 'Outer', 'Wrapper']);
});

test('a nested class header spanning lines inside an object is not a row of members; a parenthesis in a string hides nothing', () => {
  const root = tree({
    [KT + 'Scene.kt']: `
internal object Scene {
  class Shape(
    val commands: FloatArray,
    val transform: FloatArray?,
    val width: Float,
  ) : Node

  private const val OPEN = "("
  private val cache = HashMap<String, Shape>()
  fun shapes() = cache.size
}
`,
  });
  assert.deepEqual(symbols(detectHostState(root)), ['cache']);
});

test('companion and top-level mutables are rows; instance members are not; Swift statics and Objective-C statics follow the same rule', () => {
  const root = tree({
    [KT + 'Module.kt']: `
private val remoteRefusalLogged = AtomicBoolean(false)
class Module(context: Context) {
  private var instanceState = 0
  private val instanceTable = HashMap<String, Int>()
  companion object {
    const val NAME = "Module"
    private var launches = 0
    private val watchers = mutableSetOf<() -> Unit>()
  }
}
`,
    'ios/Probe.swift': `
import Foundation
var topLevelCounter = 0
final class Probe {
  static var shared: [String: Int] = [:]
  static let table = NSMutableDictionary()
  static let constant = 3
  static func make() -> Probe { Probe() }
  var instanceState = 1
}
`,
    'ios/Thing.mm': `
static NSMutableDictionary *sTable;
static NSDictionary *AstryxTable(void)
{
  static NSDictionary *table;
  static dispatch_once_t once;
  dispatch_once(&once, ^{ table = @{}; });
  return table;
}
static BOOL AstryxHelper(int value)
{
  return value > 0;
}
@implementation Thing
+ (instancetype)shared
{
  static Thing *shared;
  static dispatch_once_t once;
  dispatch_once(&once, ^{ shared = [Thing new]; });
  return shared;
}
@end
`,
  });
  assert.deepEqual(symbols(detectHostState(root)), ['+shared', 'launches', 'remoteRefusalLogged', 'sTable', 'shared', 'table', 'topLevelCounter', 'watchers']);
});

test('the ledger: an unlisted declaration, a listed one that is gone, and a wrong occurrence count all fail; a complete ledger passes', () => {
  const root = tree({
    [KT + 'Owner.kt']: `
internal object Owner {
  private var owner: Int? = null
  private val table = HashMap<String, Int>()
}
`,
  });
  const entry = (symbol, extra = {}) => ({file: KT + 'Owner.kt', symbol, scope: 'process', reason: 'test', ...extra});
  const ledger = (entries) => {
    const file = path.join(root, 'host-state.json');
    fs.writeFileSync(file, JSON.stringify({entries}));
    return checkHostState(root, file).problems;
  };
  assert.deepEqual(ledger([entry('owner'), entry('table')]), []);
  assert.match(ledger([entry('owner')]).join('\n'), /H1 .*Owner\.kt:4: process-wide state `table`/);
  assert.match(ledger([entry('owner'), entry('table'), entry('gone')]).join('\n'), /gone is listed but no longer declared/);
  assert.match(ledger([entry('owner'), entry('table', {occurrences: 2})]).join('\n'), /declared 1 time\(s\) but listed with occurrences 2/);
  assert.match(ledger([entry('owner'), entry('table', {scope: 'shared'})]).join('\n'), /unknown scope "shared"/);
});

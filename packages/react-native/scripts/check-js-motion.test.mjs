// Copyright (c) Meta Platforms, Inc. and affiliates.

// check-js-motion.mjs: every pattern has a case that is refused and a neighbour that passes; the allow-list keeps the
// rule green only for the patterns it names, and a stale entry fails.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {test} from 'node:test';

import {blankComments} from './check-gesture-a11y.mjs';
import {check, hitsIn, PATTERNS, readAllowlist, ALLOWLIST_PATH} from './check-js-motion.mjs';

const hits = source => hitsIn(blankComments(source)).map(hit => hit.pattern);

test('native-driver-off: a literal false, a false inside Platform.select, a local constant declared false — refused; true, or a constant declared true, passes', () => {
  assert.deepEqual(hits(`Animated.timing(v, {toValue: 1, useNativeDriver: false}).start();`), ['native-driver-off']);
  assert.deepEqual(hits(`Animated.timing(v, {toValue: 1, useNativeDriver: Platform.select({ios: true, default: false})}).start();`), ['native-driver-off']);
  assert.deepEqual(hits(`const NATIVE_DRIVER = false;\nAnimated.spring(v, {toValue: 1, useNativeDriver: NATIVE_DRIVER}).start();`), ['native-driver-off']);
  assert.deepEqual(hits(`Animated.timing(v, {toValue: 1, useNativeDriver: true}).start();`), []);
  assert.deepEqual(hits(`const USE_NATIVE_DRIVER = true;\nAnimated.timing(v, {toValue: 1, useNativeDriver: USE_NATIVE_DRIVER}).start();`), []);
  // A comment or a string naming the pattern is not the pattern.
  assert.deepEqual(hits(`// useNativeDriver: false would be wrong here\nconst s = "useNativeDriver: false";`), []);
});

test('animated-no-driver: a config literal without useNativeDriver — refused; with it, or a config that is not a literal, passes', () => {
  assert.deepEqual(hits(`Animated.timing(v, {toValue: 1, duration: 200}).start();`), ['animated-no-driver']);
  assert.deepEqual(hits(`const onScroll = Animated.event([{nativeEvent: {contentOffset: {y}}}], {listener});`), ['animated-no-driver']);
  assert.deepEqual(hits(`Animated.decay(v, {velocity: 2, useNativeDriver: true}).start();`), []);
  assert.deepEqual(hits(`Animated.spring(v, config).start();`), []);
  assert.deepEqual(hits(`Animated.timing(v, {toValue: 1, ...spring.config({velocity}), useNativeDriver: true}).start();`), []);
});

test('move-handler-state: a state setter, setOptions or an Animated.Value written inside a move handler — refused; the same outside, or an Animated.event in the handler, passes', () => {
  assert.deepEqual(hits(`PanResponder.create({onPanResponderMove: (_, g) => drag.setValue(g.dy)});`), ['move-handler-state']);
  assert.deepEqual(hits(`<ScrollView onScroll={e => { setOffset(e.nativeEvent.contentOffset.y); }} />`), ['move-handler-state']);
  assert.deepEqual(hits(`const r = {onResponderMove(event) { navigation.setOptions({title: event.x}); }};`), ['move-handler-state']);
  assert.deepEqual(hits(`Gesture.Pan().onUpdate(e => { position.setValue({x: e.x, y: e.y}); });`), ['move-handler-state']);
  assert.deepEqual(hits(`<View onTouchMove={event => dispatch({type: 'move', x: event.nativeEvent.pageX})} />`), ['move-handler-state']);
  // The UI-thread way: an Animated.event with the native driver as the handler.
  assert.deepEqual(hits(`<ScrollView onScroll={Animated.event([{nativeEvent: {contentOffset: {y: scrollY}}}], {useNativeDriver: true})} />`), []);
  // Setting state at the END of a gesture is fine (one settled event, not per move).
  assert.deepEqual(hits(`PanResponder.create({onPanResponderRelease: (_, g) => setOpen(g.dy > 40)});`), []);
  // A setter outside any move handler.
  assert.deepEqual(hits(`const onLayout = e => setWidth(e.nativeEvent.layout.width);`), []);
  // Timers are not state writes.
  assert.deepEqual(hits(`<ScrollView onScroll={() => { setTimeout(reveal, 50); }} />`), []);
  // The library's idiomatic shapes: a useCallback-wrapped handler, a useMemo factory, a handler passed by name
  // (const or function) — followed; a name defined nowhere in the file is not judged.
  assert.deepEqual(hits(`const onScroll = React.useCallback((event) => { setAtTop(event.nativeEvent.contentOffset.y <= 0); }, []);`), ['move-handler-state']);
  assert.deepEqual(hits(`const onScroll = useMemo(() => (e) => { setY(e.nativeEvent.contentOffset.y); }, []);`), ['move-handler-state']);
  assert.deepEqual(hits(`const onMove = (e) => { drag.setValue(e.nativeEvent.pageX); };\n<View onResponderMove={onMove} />`), ['move-handler-state']);
  assert.deepEqual(hits(`function onMove(e) { setDragging(true); }\nconst r = {onResponderMove: onMove};`), ['move-handler-state']);
  assert.deepEqual(hits(`<ScrollView onScroll={handleScroll} />`), []);
  // One hit per line even when the handler is reached twice (its definition and where it is passed).
  assert.equal(hitsIn(blankComments(`const onMove = (e) => { drag.setValue(e.x); };\n<View onResponderMove={onMove} />`)).length, 1);
  // The detail names what the write is: a position per move, a render per move, or work on every scroll frame.
  const details = hitsIn(blankComments(`PanResponder.create({onPanResponderMove: (_, g) => { drag.setValue(g.dy); setDragging(true); }});\n<ScrollView onScroll={e => setAtEnd(e.nativeEvent.contentOffset.y > 1)} />`)).map(hit => hit.detail);
  assert.match(details[0], /a JS-computed position per move/);
  assert.match(details[1], /a render per gesture move/);
  assert.match(details[2], /JS work on every scroll frame/);
});

test('animated-event-listener: an Animated.event whose JS listener writes state — refused; a listener that only reads, or forwards a ref, passes', () => {
  assert.deepEqual(hits(`const onScroll = Animated.event([{nativeEvent: {contentOffset: {y}}}], {useNativeDriver: true, listener: (e) => { setAtTop(e.nativeEvent.contentOffset.y <= 0); }});`), ['animated-event-listener']);
  assert.deepEqual(hits(`const onScroll = Animated.event([{nativeEvent: {contentOffset: {y}}}], {useNativeDriver: true, listener: (e) => { last.current = e.nativeEvent.contentOffset.y; }});`), []);
  assert.deepEqual(hits(`const onScroll = Animated.event([{nativeEvent: {contentOffset: {y}}}], {useNativeDriver: true, listener: own});`), []);
});

test('raf-loop: a function that schedules itself with requestAnimationFrame — refused; a one-shot requestAnimationFrame passes', () => {
  assert.deepEqual(hits(`const step = () => { v.setValue(x += 1); requestAnimationFrame(step); };\nrequestAnimationFrame(step);`), ['raf-loop']);
  assert.deepEqual(hits(`function tick() { layout(); requestAnimationFrame(tick); }`), ['raf-loop']);
  assert.deepEqual(hits(`requestAnimationFrame(() => measure());`), []);
  assert.deepEqual(hits(`const once = () => focus();\nrequestAnimationFrame(once);`), []);
});

test('the patterns list names every pattern the scanner emits', () => {
  const emitted = new Set(hits(`Animated.timing(v, {useNativeDriver: false}); Animated.timing(v, {toValue: 1}); PanResponder.create({onPanResponderMove: () => setX(1)}); const s = () => { requestAnimationFrame(s); }; Animated.event([{}], {useNativeDriver: true, listener: () => setY(1)});`));
  assert.deepEqual([...emitted].sort(), [...PATTERNS].sort());
});

test('the allow-list: a hit passes only through an entry naming its pattern with a reason; another pattern in the same file still fails; a stale entry fails', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-js-motion-'));
  fs.mkdirSync(path.join(root, 'src', 'A'), {recursive: true});
  fs.writeFileSync(path.join(root, 'src', 'A', 'A.tsx'), `Animated.timing(v, {toValue: 1, useNativeDriver: false}).start();\nPanResponder.create({onPanResponderMove: () => setX(1)});\n`);
  fs.writeFileSync(path.join(root, 'src', 'A', 'A.test.tsx'), `Animated.timing(v, {toValue: 1, useNativeDriver: false});`); // tests are out of scope
  fs.writeFileSync(path.join(root, 'src', 'Clean.tsx'), `Animated.timing(v, {toValue: 1, useNativeDriver: true}).start();`);
  const reason = 'A reviewer accepted this exception for a reason stated here.';
  // No list: both hits fail, with the fix.
  let result = check({root, scopes: ['library'], allowlist: {entries: []}});
  assert.equal(result.failures.length, 2);
  assert.match(result.failures[0], /^src\/A\/A\.tsx:1: native-driver-off — useNativeDriver: false\. Motion runs on the UI thread/);
  assert.match(result.failures[1], /^src\/A\/A\.tsx:2: move-handler-state — setX\( inside onPanResponderMove/);
  // One pattern allowed: the other still fails.
  result = check({root, scopes: ['library'], allowlist: {entries: [{path: 'src/A/A.tsx', patterns: ['native-driver-off'], reason}]}});
  assert.deepEqual(result.failures.map(line => line.split(' — ')[0]), ['src/A/A.tsx:2: move-handler-state']);
  // Both allowed: green, and the hits are reported as allowed.
  result = check({root, scopes: ['library'], allowlist: {entries: [{path: 'src/A/A.tsx', patterns: ['native-driver-off', 'move-handler-state'], reason}]}});
  assert.deepEqual(result.failures, []);
  assert.equal(result.hits.length, 2);
  // A stale pattern (allowed but no longer present) fails by name.
  result = check({root, scopes: ['library'], allowlist: {entries: [{path: 'src/A/A.tsx', patterns: ['native-driver-off', 'move-handler-state', 'raf-loop'], reason}]}});
  assert.deepEqual(result.failures, ['scripts/js-motion-allowlist.json: "src/A/A.tsx" no longer has a raf-loop hit (or is gone) — remove that pattern from the entry, or the entry.']);
  // A gone file fails.
  result = check({root, scopes: ['library'], allowlist: {entries: [{path: 'src/A/A.tsx', patterns: ['native-driver-off', 'move-handler-state'], reason}, {path: 'src/Gone.tsx', patterns: ['raf-loop'], reason}]}});
  assert.deepEqual(result.failures, ['scripts/js-motion-allowlist.json: "src/Gone.tsx" no longer has a raf-loop hit (or is gone) — remove that pattern from the entry, or the entry.']);
  // The entry shape: patterns from the known set, a one-sentence reason.
  const listFile = path.join(root, 'list.json');
  fs.writeFileSync(listFile, JSON.stringify({entries: [{path: 'src/A/A.tsx', patterns: ['nope'], reason: 'short'}]}));
  const read = readAllowlist(listFile);
  assert.equal(read.problems.length, 2);
  assert.match(read.problems[0], /needs "patterns"/);
  assert.match(read.problems[1], /one-sentence reason/);
});

test('declaration-scoped entries: `within` covers hits inside that declaration only, however the code is laid out; a hit outside falls to a whole-file entry or fails; a scoped entry whose declaration lost the pattern fails by name; `lines` is refused', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'astryx-js-motion-block-'));
  fs.mkdirSync(path.join(root, 'src'), {recursive: true});
  const oneLine = [
    'const handlers = {onResponderMove: () => { offset.setValue(1); }};',
    'const onScroll = (e) => { setAtTop(e.y <= 0); };',
  ].join('\n');
  // The same code as a formatter lays it out: wrapped, trailing commas, an arrow parameter without parentheses.
  const wrapped = [
    'const handlers = {',
    '  onResponderMove: () => {',
    '    offset.setValue(1);',
    '  },',
    '};',
    'const onScroll = e => {',
    '  setAtTop(',
    '    e.y <= 0,',
    '  );',
    '};',
  ].join('\n');
  const reason = 'no native view: Jest/recording host only, never on device.';
  for (const text of [oneLine, wrapped]) {
    fs.writeFileSync(path.join(root, 'src', 'Sheet.tsx'), text);
    // Only the handlers are allowed: the handlers' hit passes, the scroll handler's fails.
    let result = check({root, scopes: ['library'], allowlist: {entries: [{path: 'src/Sheet.tsx', within: 'handlers', block: 'the responder set', patterns: ['move-handler-state'], reason}]}});
    assert.deepEqual(result.failures.map(line => line.split(' — ')[0].replace(/:\d+:/, ':')), ['src/Sheet.tsx: move-handler-state']);
    assert.match(result.failures[0], /setAtTop\( inside onScroll/);
    // A second scoped entry for the scroll handler: green.
    result = check({root, scopes: ['library'], allowlist: {entries: [
      {path: 'src/Sheet.tsx', within: 'handlers', block: 'the responder set', patterns: ['move-handler-state'], reason},
      {path: 'src/Sheet.tsx', within: 'onScroll', patterns: ['move-handler-state'], reason},
    ]}});
    assert.deepEqual(result.failures, []);
    // A scoped entry whose declaration holds no such hit (or is gone) fails, naming it.
    result = check({root, scopes: ['library'], allowlist: {entries: [
      {path: 'src/Sheet.tsx', within: 'handlers', patterns: ['move-handler-state'], reason},
      {path: 'src/Sheet.tsx', within: 'onScroll', patterns: ['move-handler-state'], reason},
      {path: 'src/Sheet.tsx', within: 'gone', block: 'a gone handler', patterns: ['move-handler-state'], reason},
    ]}});
    assert.deepEqual(result.failures, ['scripts/js-motion-allowlist.json: "src/Sheet.tsx" (within gone: a gone handler) no longer has a move-handler-state hit there (or is gone) — remove that pattern from the entry, or the entry.']);
  }
  // Shape: line numbers are no key; `block` alone describes nothing; `within` is a name.
  const listFile = path.join(root, 'list.json');
  fs.writeFileSync(listFile, JSON.stringify({entries: [
    {path: 'src/Sheet.tsx', block: 'x', patterns: ['move-handler-state'], reason},
    {path: 'src/Sheet.tsx', within: 'handlers', lines: [1, 3], patterns: ['move-handler-state'], reason},
    {path: 'src/Sheet.tsx', within: 'not a name', patterns: ['move-handler-state'], reason},
  ]}));
  const read = readAllowlist(listFile);
  assert.deepEqual(read.problems, [
    'allowlist: "src/Sheet.tsx" "block" describes a declaration: name it with "within"',
    'allowlist: "src/Sheet.tsx" "lines" is not a key: name the declaration the hits sit in with "within"',
    'allowlist: "src/Sheet.tsx" "within" must be the name of a declaration in the file',
  ]);
  // A malformed entry is reported as its shape problem and nothing else: no crash in the usage check, and it covers no
  // hit (both hits fail as uncovered).
  const malformed = check({root, scopes: ['library'], allowlist: read});
  assert.deepEqual(malformed.failures.slice(0, 3), read.problems);
  assert.deepEqual(malformed.failures.slice(3).map(line => line.split(' — ')[0]), ['src/Sheet.tsx:3: move-handler-state', 'src/Sheet.tsx:7: move-handler-state']);
});

test('a formatter\'s layout gives the same hits as the one-line form', () => {
  const pairs = [
    // Animated.event's listener in a wrapped call with a trailing comma.
    [
      'const onScroll = useCallback((e) => { setTick(t => t + 1); }, []);\nconst a = Animated.event([{nativeEvent: {contentOffset: {y}}}], {useNativeDriver: true, listener: onScroll});',
      'const onScroll = useCallback(\n  e => {\n    setTick(t => t + 1);\n  },\n  [],\n);\nconst a = Animated.event(\n  [{nativeEvent: {contentOffset: {y}}}],\n  {useNativeDriver: true, listener: onScroll},\n);',
    ],
    // A config object broken over lines.
    [
      'Animated.timing(v, {toValue: 1, useNativeDriver: false}).start();',
      'Animated.timing(v, {\n  toValue: 1,\n  useNativeDriver: false,\n}).start();',
    ],
    // An expression-bodied handler wrapped after the arrow.
    [
      'const h = {onPanResponderMove: (e, g) => g.dy > 0 ? setOpen(true) : setOpen(false)};',
      'const h = {\n  onPanResponderMove: (e, g) =>\n    g.dy > 0\n      ? setOpen(true)\n      : setOpen(false),\n};',
    ],
    // A frame loop whose call wraps with a trailing comma.
    [
      'const tick = () => { step(); requestAnimationFrame(tick); };',
      'const tick = () => {\n  step();\n  requestAnimationFrame(\n    tick,\n  );\n};',
    ],
  ];
  for (const [oneLine, wrapped] of pairs) {
    const shape = text => hitsIn(text).map(hit => `${hit.pattern} ${hit.detail}`);
    assert.ok(shape(oneLine).length > 0, oneLine);
    assert.deepEqual(shape(wrapped), shape(oneLine), wrapped);
  }
});

test('the package passes with its own allow-list, and every entry is live (the list stays true)', () => {
  const result = check({allowlist: readAllowlist(ALLOWLIST_PATH)});
  assert.deepEqual(result.failures, []);
  assert.ok(result.scanned > 100);
});

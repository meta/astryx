// Copyright (c) Meta Platforms, Inc. and affiliates.

// check-motion-render.mjs: every rule has cases that are refused and neighbours that pass; the allowlists keep a rule
// green only for the file (or declaration) they name, and a stale entry fails; the native-driver key lists match the
// installed React Native.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {test} from 'node:test';

import {
  check,
  hitsIn,
  installedAllowlistSource,
  readAllowlist,
  RULES,
  SUPPORTED_STYLES,
  SUPPORTED_TRANSFORMS,
  allowlistPath,
} from './check-motion-render.mjs';

const rules = (source, file = 'x.tsx') =>
  hitsIn(source, file).hits.map(hit => hit.rule);

test('motion-render-read: __getValue, _value and addListener in a component or hook body — refused', () => {
  assert.deepEqual(
    rules(
      `function Bar({progress}) { const at = progress.__getValue(); return <View />; }`,
    ),
    ['motion-render-read'],
  );
  assert.deepEqual(rules(`function useOffset(v) { return v._value; }`), [
    'motion-render-read',
  ]);
  assert.deepEqual(
    rules(
      `const Card = React.memo(function Card({v}) { v.addListener(() => {}); return null; });`,
    ),
    ['motion-render-read'],
  );
  assert.deepEqual(
    rules(
      `const Card = React.forwardRef((props, ref) => { Keyboard.addListener('keyboardDidShow', f); return null; });`,
    ),
    ['motion-render-read'],
  );
  assert.deepEqual(
    rules(
      `class Panel extends React.Component { render() { return this.props.v.__getValue() > 0 ? <A /> : null; } }`,
    ),
    ['motion-render-read'],
  );
});

test('motion-render-read: the same in a callback that runs during render (useMemo, an array map, an IIFE) — refused', () => {
  assert.deepEqual(
    rules(
      `function Bar({v}) { const at = React.useMemo(() => v.__getValue(), [v]); return null; }`,
    ),
    ['motion-render-read'],
  );
  assert.deepEqual(
    rules(
      `function Bar({v}) { React.useMemo(() => v.addListener(f), [v]); return null; }`,
    ),
    ['motion-render-read'],
  );
  assert.deepEqual(
    rules(
      `function Bar({values}) { return values.map(v => <Text key={v.__getValue()} />); }`,
    ),
    ['motion-render-read'],
  );
  assert.deepEqual(
    rules(`function Bar({v}) { const at = (() => v._value)(); return null; }`),
    ['motion-render-read'],
  );
});

test('motion-render-read: an unnamed default-exported component counts as a component', () => {
  assert.deepEqual(
    rules(`export default function ({v}) { v.__getValue(); return null; }`),
    ['motion-render-read'],
  );
  assert.deepEqual(
    rules(
      `export default React.memo(({v}) => { v.addListener(f); return null; });`,
    ),
    ['motion-render-read'],
  );
  assert.deepEqual(
    rules(
      `export default () => { const s = useStore(); return null; };\nexport function helper(v) { return v.__getValue(); }`,
    ),
    [],
  );
});

test('motion-render-read: the same in an effect, a callback, an event handler or a plain helper — passes', () => {
  assert.deepEqual(
    rules(
      `function Bar({v}) { React.useEffect(() => { const id = v.addListener(f); return () => v.removeListener(id); }, [v]); return null; }`,
    ),
    [],
  );
  assert.deepEqual(
    rules(
      `function Bar({v}) { const onPress = React.useCallback(() => v.__getValue(), [v]); return <Pressable onPress={onPress} />; }`,
    ),
    [],
  );
  assert.deepEqual(
    rules(
      `function Bar({v}) { return <Pressable onPress={() => console.log(v.__getValue())} />; }`,
    ),
    [],
  );
  assert.deepEqual(
    rules(
      `function settledTravel(v) { return v.__getValue(); }\nconst store = {subscribe: v => v.addListener(f)};`,
    ),
    [],
  );
  // A comment or a string naming the call is not the call.
  assert.deepEqual(
    rules(
      `function Bar() { // v.__getValue() here would be wrong\n const s = "v.addListener("; return null; }`,
    ),
    [],
  );
});

test('motion-render-create: a bare creation or an eager useRef(new …) in render — refused', () => {
  assert.deepEqual(
    rules(
      `function Fade() { const v = new Animated.Value(0); return <Animated.View style={{opacity: v}} />; }`,
    ),
    ['motion-render-create'],
  );
  assert.deepEqual(
    rules(
      `function Fade() { const v = React.useRef(new Animated.Value(0)).current; return null; }`,
    ),
    ['motion-render-create'],
  );
  assert.deepEqual(
    rules(
      `function useDrag() { const xy = useRef(new Animated.ValueXY({x: 0, y: 0})); return xy; }`,
    ),
    ['motion-render-create'],
  );
  assert.deepEqual(
    rules(
      `function useTint() { const ref = useRef(null); ref.current = new Animated.Color('red'); return ref; }`,
    ),
    ['motion-render-create'],
  );
});

test('motion-render-create: creation in an array callback or an IIFE during render, or behind a guard that is not lazy — refused', () => {
  assert.deepEqual(
    rules(
      `function Dots({n}) { const values = Array.from({length: n}, () => new Animated.Value(0)); return null; }`,
    ),
    ['motion-render-create'],
  );
  assert.deepEqual(
    rules(
      `function Dots({ids}) { const values = ids.map(() => new Animated.Value(0)); return null; }`,
    ),
    ['motion-render-create'],
  );
  assert.deepEqual(
    rules(
      `function Fade() { const v = (() => new Animated.Value(0))(); return null; }`,
    ),
    ['motion-render-create'],
  );
  assert.deepEqual(
    rules(
      `function useT() { const r = useRef(null); if (r.current !== null) r.current = new Animated.Value(0); return r; }`,
    ),
    ['motion-render-create'],
  );
  assert.deepEqual(
    rules(
      `function useT() { const r = useRef(null); if (r.current != null) r.current = new Animated.Value(0); return r; }`,
    ),
    ['motion-render-create'],
  );
  assert.deepEqual(
    rules(
      `function useT() { const r = useRef(null); if (r.current === null) { f(); } else { r.current = new Animated.Value(0); } return r; }`,
    ),
    ['motion-render-create'],
  );
  assert.deepEqual(
    rules(`function useT() { let v; v ??= new Animated.Value(0); return v; }`),
    ['motion-render-create'],
  );
  // Inside a useMemo initializer, an array callback is still a lazy initializer.
  assert.deepEqual(
    rules(
      `function Dots({n}) { const values = React.useMemo(() => Array.from({length: n}, () => new Animated.Value(0)), [n]); return null; }`,
    ),
    [],
  );
});

test('motion-render-create: a null test under a negation is not a lazy guard', () => {
  assert.deepEqual(
    rules(
      `function useT() { const r = useRef(null); if (!(r.current === null)) r.current = new Animated.Value(0); return r; }`,
    ),
    ['motion-render-create'],
  );
  assert.deepEqual(
    rules(
      `function useT() { const r = useRef(null); if (r.current === null || x) r.current = new Animated.Value(0); return r; }`,
    ),
    ['motion-render-create'],
  );
  assert.deepEqual(
    rules(
      `function useT() { const r = useRef(null); if (ready && r.current == null) r.current = new Animated.Value(0); return r; }`,
    ),
    [],
  );
});

test('motion-render-create: useAnimatedValue, a lazy initializer, useMemo, module scope or a factory — passes', () => {
  assert.deepEqual(
    rules(`function Fade() { const v = useAnimatedValue(0); return null; }`),
    [],
  );
  assert.deepEqual(
    rules(
      `function useTimed() { const r = React.useRef(null); if (r.current === null) { r.current = new Animated.Value(1); } return r.current; }`,
    ),
    [],
  );
  assert.deepEqual(
    rules(
      `function useTimed() { const r = React.useRef(null); if (sticky && r.current == null) r.current = new Animated.Value(0); return r; }`,
    ),
    [],
  );
  assert.deepEqual(
    rules(
      `function useTimed() { const r = React.useRef(null); if (!r.current) r.current = new Animated.Value(0); return r; }`,
    ),
    [],
  );
  assert.deepEqual(
    rules(
      `function useTimed() { const r = React.useRef(null); r.current ??= new Animated.Value(0); return r; }`,
    ),
    [],
  );
  assert.deepEqual(
    rules(
      `function Fade() { const [v] = React.useState(() => new Animated.Value(0)); const w = React.useMemo(() => new Animated.Value(1), []); return null; }`,
    ),
    [],
  );
  assert.deepEqual(
    rules(
      `const ZERO = new Animated.Value(0);\nfunction makeStore() { return {settle: new Animated.Value(0)}; }`,
    ),
    [],
  );
  assert.deepEqual(
    rules(
      `function Header() { React.useEffect(() => { setLeaving(list => [...list, {progress: new Animated.Value(1)}]); }, []); return null; }`,
    ),
    [],
  );
  // A guard on another ref is not a lazy initializer of this one.
  assert.deepEqual(
    rules(
      `function useTimed() { const a = useRef(null); const b = useRef(null); if (a.current === null) b.current = new Animated.Value(0); return b; }`,
    ),
    ['motion-render-create'],
  );
});

test('motion-layout-slot: an animated value in a layout key, or in an unsupported transform — refused', () => {
  assert.deepEqual(
    rules(
      `function A() { const h = useAnimatedValue(0); return <Animated.View style={{height: h}} />; }`,
    ),
    ['motion-layout-slot'],
  );
  assert.deepEqual(
    rules(
      `function A({v}) { return <Animated.View style={[s.box, {marginTop: v.interpolate({inputRange: [0, 1], outputRange: [0, 8]})}]} />; }`,
    ),
    ['motion-layout-slot'],
  );
  assert.deepEqual(
    rules(
      `function A({a, b}) { return <Animated.Text style={open ? {fontSize: Animated.add(a, b)} : null} />; }`,
    ),
    ['motion-layout-slot'],
  );
  assert.deepEqual(
    rules(
      `const AnimatedPressable = Animated.createAnimatedComponent(Pressable);\nfunction A() { const w = useAnimatedValue(0); return <AnimatedPressable style={{width: w}} />; }`,
    ),
    ['motion-layout-slot'],
  );
  assert.deepEqual(
    rules(
      `function A() { const v = useAnimatedValue(0); const box = {padding: v}; return <Animated.View style={box} />; }`,
    ),
    ['motion-layout-slot'],
  );
  assert.deepEqual(
    rules(
      `function A() { const m = useAnimatedValue(0); return <Animated.View style={{transform: [{matrix: m}]}} />; }`,
    ),
    ['motion-layout-slot'],
  );
  assert.deepEqual(
    rules(
      `function A() { const v = useAnimatedValue(0); const px = v.interpolate({inputRange: [0, 1], outputRange: [0, 40]}); return <Animated.View style={{left: px}} />; }`,
    ),
    ['motion-layout-slot'],
  );
});

test('motion-layout-slot: values made by the lazy forms the create rule recommends count too', () => {
  assert.deepEqual(
    rules(
      `function A() { const [h] = React.useState(() => new Animated.Value(0)); return <Animated.View style={{height: h}} />; }`,
    ),
    ['motion-layout-slot'],
  );
  assert.deepEqual(
    rules(
      `function A() { const w = React.useMemo(() => new Animated.Value(0), []); return <Animated.View style={{width: w}} />; }`,
    ),
    ['motion-layout-slot'],
  );
  assert.deepEqual(
    rules(
      `function A() { const r = React.useRef(null); if (r.current === null) r.current = new Animated.Value(0); return <Animated.View style={{marginTop: r.current}} />; }`,
    ),
    ['motion-layout-slot'],
  );
  assert.deepEqual(
    rules(
      `function A() { const r = React.useRef(null); if (r.current === null) r.current = new Animated.Value(0); const v = r.current; return <Animated.View style={{top: v.interpolate(c)}} />; }`,
    ),
    ['motion-layout-slot'],
  );
  assert.deepEqual(
    rules(
      `function A() { const [h] = React.useState(() => new Animated.Value(0)); return <Animated.View style={{opacity: h, transform: [{translateY: h}]}} />; }`,
    ),
    [],
  );
});

test('motion-layout-slot: a name is resolved by scope (another function binding the same name to an animated value does not count)', () => {
  assert.deepEqual(
    rules(
      `function stick(v) { const base = v.interpolate(c); return base; }\nfunction Row({insets}) { const base = insets; return <Animated.View style={{left: base.left, top: base.top}} />; }`,
    ),
    [],
  );
  assert.deepEqual(
    rules(
      `function Row({top}) { const v = useAnimatedValue(0); return <Animated.View style={{top, opacity: v}} />; }\nfunction other() { const top = useAnimatedValue(1); return top; }`,
    ),
    [],
  );
});

test('motion-layout-slot: property names, object keys and same-named const styles in other functions are not the animated value', () => {
  assert.deepEqual(
    rules(
      `function A({box}) { const height = useAnimatedValue(0); return <Animated.View style={{top: box.height, opacity: height}} />; }`,
    ),
    [],
  );
  assert.deepEqual(
    rules(
      `function A({layout}) { const width = useAnimatedValue(0); return <Animated.View style={{height: layout.width, opacity: width}} />; }`,
    ),
    [],
  );
  assert.deepEqual(
    rules(
      `function A() { const width = useAnimatedValue(0); return <Animated.View style={{height: pick({width: 1}), opacity: width}} />; }`,
    ),
    [],
  );
  assert.deepEqual(
    rules(
      `function A() { const box = {height: 10}; return <Animated.View style={box} />; }\nfunction B() { const h = useAnimatedValue(0); const box = {opacity: h}; return <Animated.View style={box} />; }`,
    ),
    [],
  );
  assert.deepEqual(
    rules(
      `function A() { const h = useAnimatedValue(0); const box = {height: h}; return <Animated.View style={box} />; }\nfunction B() { const box = {height: 10}; return <View style={box} />; }`,
    ),
    ['motion-layout-slot'],
  );
});

test('motion-layout-slot: supported keys and transforms, static layout, or a plain View — passes', () => {
  assert.deepEqual(
    rules(
      `function A() { const v = useAnimatedValue(0); return <Animated.View style={{opacity: v, backgroundColor: v.interpolate(c), borderRadius: v, transform: [{translateY: v}, {scale: v}, {rotate: v.interpolate(r)}]}} />; }`,
    ),
    [],
  );
  assert.deepEqual(
    rules(
      `function A() { const v = useAnimatedValue(0); return <Animated.View style={{height: 40, width: size, opacity: v}} />; }`,
    ),
    [],
  );
  assert.deepEqual(
    rules(
      `function A() { const v = useAnimatedValue(0); return <View style={{height: v}} />; }`,
    ),
    [],
  );
});

test('the allowlist covers a rule only in the file (or declaration) it names, and a stale entry fails', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'motion-render-'));
  fs.mkdirSync(path.join(root, 'src', 'A'), {recursive: true});
  fs.writeFileSync(
    path.join(root, 'src', 'A', 'A.tsx'),
    `export function A({v}) { const at = v.__getValue(); return null; }\nexport function B({v}) { v.addListener(f); return null; }\n`,
  );
  const empty = {entries: [], problems: []};
  const lists = read => ({
    'motion-render-read': read,
    'motion-render-create': empty,
    'motion-layout-slot': empty,
  });
  assert.equal(check({root, allowlists: lists(empty)}).failures.length, 2);
  const reason = 'The reading feeds a one-off measure that runs only in tests.';
  assert.deepEqual(
    check({
      root,
      allowlists: lists({
        entries: [{path: 'src/A/A.tsx', reason}],
        problems: [],
      }),
    }).failures,
    [],
  );
  const scoped = check({
    root,
    allowlists: lists({
      entries: [{path: 'src/A/A.tsx', within: 'A', reason}],
      problems: [],
    }),
  });
  assert.equal(scoped.failures.length, 1);
  assert.match(scoped.failures[0], /src\/A\/A\.tsx:2: motion-render-read/);
  const stale = check({
    root,
    allowlists: lists({
      entries: [
        {path: 'src/A/A.tsx', reason},
        {path: 'src/A/Gone.tsx', reason},
      ],
      problems: [],
    }),
  });
  assert.deepEqual(stale.failures, [
    'scripts/motion-render-read-allowlist.json: "src/A/Gone.tsx" no longer has a motion-render-read hit (or is gone) — remove the entry.',
  ]);
  // A test file is not scanned.
  fs.writeFileSync(
    path.join(root, 'src', 'A', 'A.test.tsx'),
    `function T({v}) { return v.__getValue(); }\n`,
  );
  assert.deepEqual(
    check({
      root,
      allowlists: lists({
        entries: [{path: 'src/A/A.tsx', reason}],
        problems: [],
      }),
    }).failures,
    [],
  );
});

test('allowlist entries need a path, a sentence of reason, and no line numbers', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'motion-render-list-'));
  const file = path.join(dir, 'motion-render-read-allowlist.json');
  fs.writeFileSync(
    file,
    JSON.stringify({
      entries: [
        {path: 'src/A.tsx', reason: 'short'},
        {
          path: 'src/B.tsx',
          lines: [3],
          reason: 'The reading is part of a measure the inspector runs.',
        },
        {
          path: 'src/C.tsx',
          block: 'x',
          reason: 'The reading is part of a measure the inspector runs.',
        },
      ],
    }),
  );
  const {problems} = readAllowlist('motion-render-read', file);
  assert.equal(problems.length, 3);
});

test('the repository is clean and every allowlist is well formed', () => {
  for (const rule of RULES)
    assert.deepEqual(readAllowlist(rule, allowlistPath(rule)).problems, []);
  assert.deepEqual(check().failures, []);
});

test("the native-driver key lists match React Native's NativeAnimatedAllowlist.js (feature flags at their defaults)", () => {
  const source = installedAllowlistSource();
  const block = name => {
    const start = source.indexOf(`const ${name}`);
    assert.ok(start >= 0, `${name} in NativeAnimatedAllowlist.js`);
    const open = source.indexOf('{', source.indexOf('=', start));
    let depth = 0;
    let end = open;
    for (; end < source.length; end++) {
      if (source[end] === '{') depth++;
      else if (source[end] === '}' && --depth === 0) break;
    }
    // Keys behind a feature flag (`...(ReactNativeFeatureFlags.x() ? {...} : {})`) are off by default: drop them.
    const body = source
      .slice(open + 1, end)
      .replace(/\.\.\.\(ReactNativeFeatureFlags[\s\S]*?:\s*\{\}\)/g, '');
    const keys = new Set(
      [...body.matchAll(/^\s*(\w+):\s*true/gm)].map(match => match[1]),
    );
    if (/\.\.\.SUPPORTED_COLOR_STYLES/.test(body))
      for (const key of block('SUPPORTED_COLOR_STYLES')) keys.add(key);
    return keys;
  };
  assert.deepEqual(
    [...block('SUPPORTED_STYLES')].sort(),
    [...SUPPORTED_STYLES].sort(),
  );
  assert.deepEqual(
    [...block('SUPPORTED_TRANSFORMS')].sort(),
    [...SUPPORTED_TRANSFORMS].sort(),
  );
});

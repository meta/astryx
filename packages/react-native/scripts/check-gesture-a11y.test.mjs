// Copyright (c) Meta Platforms, Inc. and affiliates.

// The gesture-accessibility check (check-gesture-a11y.mjs) on synthetic trees: what registers a gesture, what declares an
// alternative, the justification comment, the allowlist (and a stale entry), comments and strings never triggering, and
// — non-vacuous — that the package's own tree is scanned with the known registrations among the results.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {test} from 'node:test';
import {blankComments, check, PACKAGE_ROOT, SCOPES, triggersIn} from './check-gesture-a11y.mjs';

function tree(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'gesture-a11y-'));
  for (const [relative, content] of Object.entries(files)) {
    const full = path.join(root, relative);
    fs.mkdirSync(path.dirname(full), {recursive: true});
    fs.writeFileSync(full, content);
  }
  return root;
}

const NONE = {entries: [], problems: []};
const run = (files, options = {}) => check({root: tree(files), allowlist: NONE, ...options});

test('a PanResponder with no alternative fails with file:line and the trigger; accessibilityActions in the file passes', () => {
  const bare = run({'src/Swipe/Swipe.tsx': "import {PanResponder} from 'react-native';\nconst r = PanResponder.create({});\n"}, {scopes: ['library']});
  assert.equal(bare.failures.length, 1);
  assert.match(bare.failures[0], /^src\/Swipe\/Swipe\.tsx:2: PanResponder\.create\( registers a gesture/);
  const declared = run({'src/Swipe/Swipe.tsx': "const r = PanResponder.create({});\nconst p = {accessibilityActions: [{name: 'dismiss'}]};\n"}, {scopes: ['library']});
  assert.deepEqual(declared.failures, []);
  assert.deepEqual(declared.triggered, ['src/Swipe/Swipe.tsx']);
});

test('a justification comment passes in any comment syntax; a trigger named only in a comment or a string is not a registration', () => {
  const justified = run({'src/A/A.tsx': "// a11y-alternative: the header's Next button\nconst d = useDragOwner({owns});\n"}, {scopes: ['library']});
  assert.deepEqual(justified.failures, []);
  const block = run({'src/A/A.tsx': "/* a11y-alternative: Close button */\nconst d = useDragOwner({owns});\n"}, {scopes: ['library']});
  assert.deepEqual(block.failures, []);
  const empty = run({'src/A/A.tsx': "// a11y-alternative:\nconst d = useDragOwner({owns});\n"}, {scopes: ['library']});
  assert.equal(empty.failures.length, 1, 'an empty justification names nothing');
  const prose = run({'src/A/A.tsx': "// PanResponder.create( is not used here; useDragOwner( neither\nconst words = 'onResponderMove';\n"}, {scopes: ['library']});
  assert.deepEqual(prose.failures, []);
  assert.deepEqual(prose.triggered, []);
});

test('onLongPress: an own handler registers; forwarding another object\'s member, a destructuring or a type does not', () => {
  const own = [
    'onLongPress={() => hold(key)}',
    'onLongPress={async () => hold(key)}',
    'onLongPress={event => hold(event)}',
    'onLongPress={hold}',
    'onLongPress: hold,',
    'onLongPress: (event: GestureResponderEvent) => {',
    'onLongPress={function () {}}',
    'onLongPress={useCallback(() => hold(), [hold])}',
    'onLongPress={makeHold(key)}',
  ];
  for (const line of own) {
    const hits = triggersIn(`<P ${line} />`, SCOPES.library.triggers);
    assert.ok(hits.some(hit => hit.name === 'onLongPress handler'), `registers: ${line}`);
  }
  const notOwn = ['onLongPress={tooltip.onLongPress}', 'onLongPress: (() => void) | undefined;', 'const {onLongPress, onPress} = props;', 'onLongPress?: () => void;', 'if (control.props.onLongPress) {}'];
  for (const line of notOwn) {
    const hits = triggersIn(line, SCOPES.library.triggers);
    assert.ok(!hits.some(hit => hit.name === 'onLongPress handler'), `does not register: ${line}`);
  }
});

test('the other JavaScript, iOS and Android registrations are triggers', () => {
  const js = ["const z = Gesture.Tap().numberOfTaps(2).onEnd(zoom);", "<PanGestureHandler onGestureEvent={h} />", 'const h = useAnimatedGestureHandler({});', "Gesture.Hover()"];
  for (const line of js) assert.ok(triggersIn(line, SCOPES.library.triggers).length > 0, `registers: ${line}`);
  assert.equal(triggersIn('Gesture.Tap().numberOfTaps(1)', SCOPES.library.triggers).length, 0, 'a single tap is a tap');
  // A formatter's layout: the chain over lines, member access wrapped.
  const names = code => triggersIn(code, SCOPES.library.triggers).map(hit => hit.name);
  assert.deepEqual(names('const z = Gesture.Tap()\n  .numberOfTaps(2)\n  .onEnd(zoom);'), ['Gesture.Tap() with several taps']);
  assert.deepEqual(names('const z = Gesture.Tap()\n  .maxDuration(250)\n  .numberOfTaps(\n    2,\n  );'), ['Gesture.Tap() with several taps']);
  assert.deepEqual(names('const z = Gesture.Tap().onEnd(a);\nconst y = other.numberOfTaps(2);'), [], 'another statement');
  assert.deepEqual(names('const r = PanResponder\n  .create({});\nconst g = Gesture\n  .Pan();'), ['PanResponder.create(', 'Gesture.<kind>(']);
  const ios = ['_pan = [UIPanGestureRecognizer new];', '_hover = [[UIHoverGestureRecognizer alloc] initWithTarget:self action:nil];', '- (void)touchesMoved:(NSSet *)t withEvent:(UIEvent *)e {}'];
  for (const line of ios) assert.ok(triggersIn(line, SCOPES.ios.triggers).length > 0, `registers: ${line}`);
  const android = ['override fun dispatchTouchEvent(ev: MotionEvent): Boolean = true', 'Modifier.pointerInput(Unit) { detectDragGestures { _, _ -> } }', 'detectTransformGestures { _, pan, zoom, _ -> }'];
  for (const line of android) assert.ok(triggersIn(line, SCOPES.android.triggers).length > 0, `registers: ${line}`);
});

test('iOS and Android triggers and declarations', () => {
  const ios = run(
    {
      'platform/ios/x/AstryxX.mm': '- (void)a { _pan = [[UIPanGestureRecognizer alloc] initWithTarget:self action:@selector(p:)]; }\n',
      'platform/ios/y/AstryxY.mm': '@interface AstryxYRecognizer : UIGestureRecognizer\n@end\n- (void)b { self.accessibilityCustomActions = @[]; }\n',
      'platform/ios/z/AstryxZ.mm': '- (void)touchesBegan:(NSSet *)t withEvent:(UIEvent *)e {}\n// a11y-alternative: the Close button\n',
      'platform/ios/Tests/AstryxTests.mm': '[[UIPinchGestureRecognizer alloc] init];\n',
    },
    {scopes: ['ios']},
  );
  assert.equal(ios.failures.length, 1);
  assert.match(ios.failures[0], /^platform\/ios\/x\/AstryxX\.mm:1: UIPanGestureRecognizer registers/);
  const android = run(
    {
      'platform/android/src/a/A.kt': 'class A : View() {\n  override fun onTouchEvent(event: MotionEvent): Boolean = true\n}\n',
      'platform/android/src/b/B.kt': 'val d = GestureDetector(context, listener)\nnode.addAction(AccessibilityActionCompat(1, "Open"))\n',
      'platform/android/src/c/C.kt': 'itemView.setOnLongClickListener { true }\n// a11y-alternative: TalkBack long click\n',
      'platform/android/src/test/D.kt': 'val d = ScaleGestureDetector(context, listener)\n',
    },
    {scopes: ['android']},
  );
  assert.equal(android.failures.length, 1);
  assert.match(android.failures[0], /^platform\/android\/src\/a\/A\.kt:2: onTouchEvent override registers/);
});

test('the allowlist excuses a file with a reason; a stale entry and a reason that is not a sentence fail', () => {
  const files = {'platform/ios/q/AstryxQ.mm': '- (void)touchesBegan:(NSSet *)t withEvent:(UIEvent *)e {}\n', 'platform/ios/r/AstryxR.mm': '- (void)nothing {}\n'};
  const ok = check({root: tree(files), scopes: ['ios'], allowlist: {entries: [{path: 'platform/ios/q/AstryxQ.mm', reason: 'It only routes touches and offers no affordance of its own.'}], problems: []}});
  assert.deepEqual(ok.failures, []);
  const stale = check({root: tree(files), scopes: ['ios'], allowlist: {entries: [{path: 'platform/ios/q/AstryxQ.mm', reason: 'It only routes touches and offers no affordance of its own.'}, {path: 'platform/ios/r/AstryxR.mm', reason: 'It once had a recognizer and now it has none at all.'}], problems: []}});
  assert.equal(stale.failures.length, 1);
  assert.match(stale.failures[0], /AstryxR\.mm" registers no gesture/);
  const outOfScope = check({root: tree(files), scopes: ['android'], allowlist: {entries: [{path: 'platform/ios/q/AstryxQ.mm', reason: 'It only routes touches and offers no affordance of its own.'}], problems: []}});
  assert.deepEqual(outOfScope.failures, [], 'an entry outside the scanned scopes is not judged');
});

test('blankComments keeps line numbers, blanks comments and the insides of strings', () => {
  const out = blankComments("a // x\n/* y\nz */ b 'q // w' c\n");
  assert.equal(out.split('\n').length, 4);
  assert.match(out, /b ' {6}' c/);
  assert.doesNotMatch(out, /x|y|z|w/);
});

test('the package tree itself passes, and the known registrations are among what was scanned (the check is not vacuous)', () => {
  const result = check({});
  assert.deepEqual(result.failures, []);
  for (const expected of ['src/Item/internal/swipe.tsx', 'src/TabBar/TabBar.tsx', 'src/Slider/Slider.tsx', 'platform/ios/controls/AstryxSwipeRow.mm', 'platform/ios/navigation/AstryxTabsHostSurfaceView.mm', 'platform/android/src/controls/java/org/astryx/platform/gestures/AstryxSwipeRow.kt']) {
    assert.ok(result.triggered.includes(expected), `${expected} registers a gesture and was scanned`);
  }
  assert.ok(fs.existsSync(path.join(PACKAGE_ROOT, 'scripts', 'gesture-a11y-allowlist.json')));
});

// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The iOS stack host's decisions (the navigation design §3.2, §5.7.2), compiled with the machine's C compiler and run: the
 * pure C blocks between `BEGIN`/`END` markers in ios/navigation/AstryxStackHostSurfaceView.mm (how the stack changes from the
 * actual stack to the router's, which changes animate, which drags start the content pop) and
 * ios/navigation/AstryxBackSwipeGate.mm (whether a drag on a horizontal scroll view goes to the back swipe or the
 * scroll view), ios/navigation/AstryxFullWidthPop.mm (when the full-width pan below iOS 26 begins, its
 * progress, and whether a release finishes the pop), ios/navigation/AstryxContentScrollRule.h (where a screen finds
 * its content scroll view) and ios/navigation/AstryxScreenLayoutRule.h (whether its content lays out under the bar). UIKit's behaviour around them is the simulator evidence; this checks the rules.
 */
import {execFileSync, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const read = (file: string) =>
  fs.readFileSync(path.join(__dirname, '../../ios/navigation', file), 'utf8');
const stack =
  /\/\/ BEGIN AstryxStackDecisions[^\n]*\n([\s\S]*?)\/\/ END AstryxStackDecisions/.exec(
    read('AstryxStackHostSurfaceView.mm'),
  )?.[1];
const gate =
  /\/\/ BEGIN AstryxBackSwipeDecision[^\n]*\n([\s\S]*?)\/\/ END AstryxBackSwipeDecision/.exec(
    read('AstryxBackSwipeGate.mm'),
  )?.[1];
const fullWidth =
  /\/\/ BEGIN AstryxFullWidthPopDecision[^\n]*\n([\s\S]*?)\/\/ END AstryxFullWidthPopDecision/.exec(
    read('AstryxFullWidthPop.mm'),
  )?.[1];
const contentScroll =
  /\/\/ BEGIN AstryxContentScrollRule[^\n]*\n([\s\S]*?)\/\/ END AstryxContentScrollRule/.exec(
    read('AstryxContentScrollRule.h'),
  )?.[1];
const screenLayout =
  /\/\/ BEGIN AstryxScreenLayoutRule[^\n]*\n([\s\S]*?)\/\/ END AstryxScreenLayoutRule/.exec(
    read('AstryxScreenLayoutRule.h'),
  )?.[1];
const largeTitle =
  /\/\/ BEGIN AstryxLargeTitleRule[^\n]*\n([\s\S]*?)\/\/ END AstryxLargeTitleRule/.exec(
    read('AstryxLargeTitleRule.h'),
  )?.[1];
const compiler = ['cc', 'clang', 'gcc'].find(
  name => spawnSync(name, ['--version'], {stdio: 'ignore'}).status === 0,
);

const HARNESS = `
#include <stdio.h>
#define N(a) ((int)(sizeof(a) / sizeof((a)[0])))
static void classify(const char *name, const long *c, int cn, const long *d, int dn) { printf("%s %d\\n", name, (int)AstryxStackClassify(c, cn, d, dn)); }
int main(void) {
  long ab[] = {1, 2}, abc[] = {1, 2, 3}, a[] = {1}, abd[] = {1, 2, 4}, ac[] = {1, 3}, ba[] = {2, 1}, abb[] = {1, 2, 2};
  classify("same", ab, 2, ab, 2);
  classify("push", ab, 2, abc, 3);
  classify("pop1", abc, 3, ab, 2);
  classify("pop2", abc, 3, a, 1);
  classify("replace", abc, 3, abd, 3);
  classify("replace-with-below", abc, 3, abb, 3);
  classify("reset-middle", abc, 3, ac, 2);
  classify("reorder", ab, 2, ba, 2);
  classify("first", (const long *)0, 0, a, 1);
  classify("empty", ab, 2, (const long *)0, 0);
  printf("anim-push %d\\n", AstryxStackChangeAnimates(AstryxStackChangePush, true, 2));
  printf("anim-pop %d\\n", AstryxStackChangeAnimates(AstryxStackChangePop, true, 2));
  printf("anim-replace %d\\n", AstryxStackChangeAnimates(AstryxStackChangeReplace, true, 2));
  printf("anim-set %d\\n", AstryxStackChangeAnimates(AstryxStackChangeSet, true, 2));
  printf("anim-offscreen %d\\n", AstryxStackChangeAnimates(AstryxStackChangePush, false, 2));
  printf("anim-first %d\\n", AstryxStackChangeAnimates(AstryxStackChangePush, true, 0));
  printf("dir-right %d\\n", AstryxContentPopDirectionBegins(10, 2, false));
  printf("dir-left %d\\n", AstryxContentPopDirectionBegins(-10, 2, false));
  printf("dir-vertical %d\\n", AstryxContentPopDirectionBegins(3, 10, false));
  printf("dir-rtl-left %d\\n", AstryxContentPopDirectionBegins(-10, 2, true));
  printf("dir-rtl-right %d\\n", AstryxContentPopDirectionBegins(10, 2, true));
  printf("gate-vertical %d\\n", (int)AstryxBackSwipeDecide(2, 6, false, AstryxGatePolicyAtLeadingEdge, true, true, false));
  printf("gate-edge-trailing %d\\n", (int)AstryxBackSwipeDecide(6, 1, false, AstryxGatePolicyAtLeadingEdge, true, true, false));
  printf("gate-mid-trailing %d\\n", (int)AstryxBackSwipeDecide(6, 1, false, AstryxGatePolicyAtLeadingEdge, false, true, false));
  printf("gate-edge-leading %d\\n", (int)AstryxBackSwipeDecide(-6, 1, false, AstryxGatePolicyAtLeadingEdge, true, true, false));
  printf("gate-edge-no-pop %d\\n", (int)AstryxBackSwipeDecide(6, 1, false, AstryxGatePolicyAtLeadingEdge, true, false, false));
  printf("gate-always-mid %d\\n", (int)AstryxBackSwipeDecide(6, 1, false, AstryxGatePolicyAlways, false, true, false));
  printf("gate-never-edge %d\\n", (int)AstryxBackSwipeDecide(6, 1, false, AstryxGatePolicyNever, true, true, false));
  printf("gate-rtl-edge %d\\n", (int)AstryxBackSwipeDecide(-6, 1, true, AstryxGatePolicyAtLeadingEdge, true, true, false));
  printf("strip-trailing-mid %d\\n", (int)AstryxBackSwipeDecide(6, 1, false, AstryxGatePolicyAtLeadingEdge, false, true, true));
  printf("strip-leading %d\\n", (int)AstryxBackSwipeDecide(-6, 1, false, AstryxGatePolicyAtLeadingEdge, false, true, true));
  printf("strip-vertical %d\\n", (int)AstryxBackSwipeDecide(1, 6, false, AstryxGatePolicyAtLeadingEdge, false, true, true));
  printf("cs-no-id %d\\n", (int)AstryxContentScrollWhere(false, false));
  printf("cs-id-found %d\\n", (int)AstryxContentScrollWhere(true, true));
  printf("cs-id-missing %d\\n", (int)AstryxContentScrollWhere(true, false));
  printf("cs-target-pager %d\\n", AstryxContentScrollAccepts(AstryxContentScrollInTarget, true));
  printf("cs-screen-pager %d\\n", AstryxContentScrollAccepts(AstryxContentScrollInScreen, true));
  printf("cs-screen-vertical %d\\n", AstryxContentScrollAccepts(AstryxContentScrollInScreen, false));
  printf("cs-again-empty %d\\n", AstryxContentScrollLooksAgain(false, false, false, false));
  printf("cs-again-fallback-unchecked %d\\n", AstryxContentScrollLooksAgain(true, true, true, false));
  printf("cs-again-fallback-checked %d\\n", AstryxContentScrollLooksAgain(true, true, true, true));
  printf("cs-again-target-held %d\\n", AstryxContentScrollLooksAgain(true, false, true, false));
  printf("cs-again-no-id %d\\n", AstryxContentScrollLooksAgain(true, true, false, false));
  printf("cs-miss-held %d\\n", (int)AstryxContentScrollOnMiss(true));
  printf("cs-miss-none %d\\n", (int)AstryxContentScrollOnMiss(false));
  printf("cs-mirror %d\\n", AstryxContentScrollIsMirror(-1, 0, 0, 1));
  printf("cs-mirror-identity %d\\n", AstryxContentScrollIsMirror(1, 0, 0, 1));
  printf("cs-mirror-inverted %d\\n", AstryxContentScrollIsMirror(1, 0, 0, -1));
  printf("cs-mirror-both %d\\n", AstryxContentScrollIsMirror(-1, 0, 0, -1));
  printf("cs-unmirror-vertical %d\\n", AstryxContentScrollUnmirrors(true, false, 402, 402));
  printf("cs-unmirror-not-mirrored %d\\n", AstryxContentScrollUnmirrors(false, false, 402, 402));
  printf("cs-unmirror-bounces %d\\n", AstryxContentScrollUnmirrors(true, true, 402, 402));
  printf("cs-unmirror-wide %d\\n", AstryxContentScrollUnmirrors(true, false, 1200, 402));
  printf("cs-unmirror-rounding %d\\n", AstryxContentScrollUnmirrors(true, false, 402.5, 402));
  printf("lay-opaque %d\\n", AstryxScreenExtendsUnderBar(true, false, true, false));
  printf("lay-glass %d\\n", AstryxScreenExtendsUnderBar(true, false, false, false));
  printf("lay-transparent %d\\n", AstryxScreenExtendsUnderBar(true, true, true, false));
  printf("lay-hidden %d\\n", AstryxScreenExtendsUnderBar(false, false, true, false));
  printf("lay-opaque-large %d\\n", AstryxScreenExtendsUnderBar(true, false, true, true));
  printf("edge-first %d\\n", AstryxBarEdgeShouldEmit(-1, 0, true));
  printf("edge-same %d\\n", AstryxBarEdgeShouldEmit(116, 116.3, false));
  printf("edge-moved %d\\n", AstryxBarEdgeShouldEmit(116, 116.6, false));
  printf("edge-down %d\\n", AstryxBarEdgeShouldEmit(168, 116, false));
  printf("edge-appear-same %d\\n", AstryxBarEdgeShouldEmit(116, 116, true));
  printf("follow-recent %d\\n", AstryxBarEdgeKeepsFollowing(10.0, 10.2, 9.9, false, false));
  printf("follow-animating %d\\n", AstryxBarEdgeKeepsFollowing(10.0, 9.0, 9.5, true, false));
  printf("follow-transition %d\\n", AstryxBarEdgeKeepsFollowing(10.0, 9.0, 9.5, false, true));
  printf("follow-idle %d\\n", AstryxBarEdgeKeepsFollowing(10.0, 9.0, 9.5, false, false));
  printf("follow-looping-capped %d\\n", AstryxBarEdgeKeepsFollowing(20.0, 9.0, 9.5, true, false));
  printf("tb-down %d\\n", AstryxToolbarScrollHides(false, 120, 100, -168, 2000));
  printf("tb-small %d\\n", AstryxToolbarScrollHides(false, 105, 100, -168, 2000));
  printf("tb-up %d\\n", AstryxToolbarScrollHides(true, 80, 100, -168, 2000));
  printf("tb-up-small %d\\n", AstryxToolbarScrollHides(true, 95, 100, -168, 2000));
  printf("tb-top %d\\n", AstryxToolbarScrollHides(true, -168, -100, -168, 2000));
  printf("tb-end %d\\n", AstryxToolbarScrollHides(true, 2000, 1900, -168, 2000));
  printf("edge-opaque-large %d\\n", AstryxExpandedBarIsTransparent(true, false, true, true));
  printf("edge-opaque-inline %d\\n", AstryxExpandedBarIsTransparent(true, false, true, false));
  printf("edge-glass-large %d\\n", AstryxExpandedBarIsTransparent(true, false, false, true));
  printf("edge-transparent-large %d\\n", AstryxExpandedBarIsTransparent(true, true, true, true));
  printf("edge-hidden %d\\n", AstryxExpandedBarIsTransparent(false, false, true, true));
  printf("horiz-pager %d\\n", AstryxScrollsHorizontallySizes(1850, 160, 370, 160, true));
  printf("horiz-fraction %d\\n", AstryxScrollsHorizontallySizes(1850, 160.6, 370, 160, true));
  printf("horiz-vertical-list %d\\n", AstryxScrollsHorizontallySizes(402, 4000, 402, 800, true));
  printf("horiz-both %d\\n", AstryxScrollsHorizontallySizes(1850, 400, 370, 160, true));
  printf("horiz-disabled %d\\n", AstryxScrollsHorizontallySizes(1850, 160, 370, 160, false));
  printf("fail-possible %d\\n", AstryxGateShouldFail(0, true));
  printf("fail-began-held %d\\n", AstryxGateShouldFail(1, true));
  printf("fail-changed %d\\n", AstryxGateShouldFail(2, true));
  printf("fail-failed %d\\n", AstryxGateShouldFail(5, true));
  printf("fail-disabled %d\\n", AstryxGateShouldFail(0, false));
  printf("strip-no-pop %d\\n", (int)AstryxBackSwipeDecide(6, 1, false, AstryxGatePolicyAtLeadingEdge, false, false, true));
  printf("policy-Always-ltr-edge-trailing %d\\n", (int)AstryxBackSwipeDecide(6, 1, false, AstryxGatePolicyAlways, true, true, false));
  printf("policy-Always-ltr-edge-leading %d\\n", (int)AstryxBackSwipeDecide(-6, 1, false, AstryxGatePolicyAlways, true, true, false));
  printf("policy-Always-ltr-mid-trailing %d\\n", (int)AstryxBackSwipeDecide(6, 1, false, AstryxGatePolicyAlways, false, true, false));
  printf("policy-Always-ltr-mid-leading %d\\n", (int)AstryxBackSwipeDecide(-6, 1, false, AstryxGatePolicyAlways, false, true, false));
  printf("policy-Always-rtl-edge-trailing %d\\n", (int)AstryxBackSwipeDecide(-6, 1, true, AstryxGatePolicyAlways, true, true, false));
  printf("policy-Always-rtl-edge-leading %d\\n", (int)AstryxBackSwipeDecide(6, 1, true, AstryxGatePolicyAlways, true, true, false));
  printf("policy-Always-rtl-mid-trailing %d\\n", (int)AstryxBackSwipeDecide(-6, 1, true, AstryxGatePolicyAlways, false, true, false));
  printf("policy-Always-rtl-mid-leading %d\\n", (int)AstryxBackSwipeDecide(6, 1, true, AstryxGatePolicyAlways, false, true, false));
  printf("strip-Always-ltr %d\\n", (int)AstryxBackSwipeDecide(6, 1, false, AstryxGatePolicyAlways, false, true, true));
  printf("strip-Always-rtl %d\\n", (int)AstryxBackSwipeDecide(-6, 1, true, AstryxGatePolicyAlways, false, true, true));
  printf("policy-AtLeadingEdge-ltr-edge-trailing %d\\n", (int)AstryxBackSwipeDecide(6, 1, false, AstryxGatePolicyAtLeadingEdge, true, true, false));
  printf("policy-AtLeadingEdge-ltr-edge-leading %d\\n", (int)AstryxBackSwipeDecide(-6, 1, false, AstryxGatePolicyAtLeadingEdge, true, true, false));
  printf("policy-AtLeadingEdge-ltr-mid-trailing %d\\n", (int)AstryxBackSwipeDecide(6, 1, false, AstryxGatePolicyAtLeadingEdge, false, true, false));
  printf("policy-AtLeadingEdge-ltr-mid-leading %d\\n", (int)AstryxBackSwipeDecide(-6, 1, false, AstryxGatePolicyAtLeadingEdge, false, true, false));
  printf("policy-AtLeadingEdge-rtl-edge-trailing %d\\n", (int)AstryxBackSwipeDecide(-6, 1, true, AstryxGatePolicyAtLeadingEdge, true, true, false));
  printf("policy-AtLeadingEdge-rtl-edge-leading %d\\n", (int)AstryxBackSwipeDecide(6, 1, true, AstryxGatePolicyAtLeadingEdge, true, true, false));
  printf("policy-AtLeadingEdge-rtl-mid-trailing %d\\n", (int)AstryxBackSwipeDecide(-6, 1, true, AstryxGatePolicyAtLeadingEdge, false, true, false));
  printf("policy-AtLeadingEdge-rtl-mid-leading %d\\n", (int)AstryxBackSwipeDecide(6, 1, true, AstryxGatePolicyAtLeadingEdge, false, true, false));
  printf("strip-AtLeadingEdge-ltr %d\\n", (int)AstryxBackSwipeDecide(6, 1, false, AstryxGatePolicyAtLeadingEdge, false, true, true));
  printf("strip-AtLeadingEdge-rtl %d\\n", (int)AstryxBackSwipeDecide(-6, 1, true, AstryxGatePolicyAtLeadingEdge, false, true, true));
  printf("policy-Never-ltr-edge-trailing %d\\n", (int)AstryxBackSwipeDecide(6, 1, false, AstryxGatePolicyNever, true, true, false));
  printf("policy-Never-ltr-edge-leading %d\\n", (int)AstryxBackSwipeDecide(-6, 1, false, AstryxGatePolicyNever, true, true, false));
  printf("policy-Never-ltr-mid-trailing %d\\n", (int)AstryxBackSwipeDecide(6, 1, false, AstryxGatePolicyNever, false, true, false));
  printf("policy-Never-ltr-mid-leading %d\\n", (int)AstryxBackSwipeDecide(-6, 1, false, AstryxGatePolicyNever, false, true, false));
  printf("policy-Never-rtl-edge-trailing %d\\n", (int)AstryxBackSwipeDecide(-6, 1, true, AstryxGatePolicyNever, true, true, false));
  printf("policy-Never-rtl-edge-leading %d\\n", (int)AstryxBackSwipeDecide(6, 1, true, AstryxGatePolicyNever, true, true, false));
  printf("policy-Never-rtl-mid-trailing %d\\n", (int)AstryxBackSwipeDecide(-6, 1, true, AstryxGatePolicyNever, false, true, false));
  printf("policy-Never-rtl-mid-leading %d\\n", (int)AstryxBackSwipeDecide(6, 1, true, AstryxGatePolicyNever, false, true, false));
  printf("strip-Never-ltr %d\\n", (int)AstryxBackSwipeDecide(6, 1, false, AstryxGatePolicyNever, false, true, true));
  printf("strip-Never-rtl %d\\n", (int)AstryxBackSwipeDecide(-6, 1, true, AstryxGatePolicyNever, false, true, true));
  printf("back-custom %d\\n", (int)AstryxBackTitleSourceFor(true, true));
  printf("back-custom-no-below %d\\n", (int)AstryxBackTitleSourceFor(true, false));
  printf("back-below %d\\n", (int)AstryxBackTitleSourceFor(false, true));
  printf("back-system %d\\n", (int)AstryxBackTitleSourceFor(false, false));
  printf("fw-right %d\\n", AstryxFullWidthPopBegins(12, 3, false));
  printf("fw-left %d\\n", AstryxFullWidthPopBegins(-12, 3, false));
  printf("fw-vertical %d\\n", AstryxFullWidthPopBegins(4, 12, false));
  printf("fw-rtl-left %d\\n", AstryxFullWidthPopBegins(-12, 3, true));
  printf("fw-progress-half %d\\n", (int)(AstryxFullWidthPopProgress(201, 402, false) * 100));
  printf("fw-progress-back %d\\n", (int)(AstryxFullWidthPopProgress(-40, 402, false) * 100));
  printf("fw-progress-over %d\\n", (int)(AstryxFullWidthPopProgress(600, 402, false) * 100));
  printf("fw-progress-rtl %d\\n", (int)(AstryxFullWidthPopProgress(-201, 402, true) * 100));
  printf("fw-progress-zero-width %d\\n", (int)(AstryxFullWidthPopProgress(10, 0, false) * 100));
  printf("fw-finish-far %d\\n", AstryxFullWidthPopFinishes(0.6, 0, false));
  printf("fw-finish-fling %d\\n", AstryxFullWidthPopFinishes(0.2, 500, false));
  printf("fw-cancel-short %d\\n", AstryxFullWidthPopFinishes(0.3, 100, false));
  printf("fw-cancel-back-fling %d\\n", AstryxFullWidthPopFinishes(0.7, -500, false));
  printf("fw-finish-rtl-fling %d\\n", AstryxFullWidthPopFinishes(0.2, -500, true));
  /* contentWidth 1850, width 370 (offset range 0..1480). */
  printf("lead-ltr-0 %d\\n", AstryxAtLeadingEdgeOffsets(0, 0, 0, 1850, 370, false, false));
  printf("lead-ltr-mid %d\\n", AstryxAtLeadingEdgeOffsets(740, 0, 0, 1850, 370, false, false));
  printf("lead-rtl-plain-end %d\\n", AstryxAtLeadingEdgeOffsets(1480, 0, 0, 1850, 370, true, false));
  printf("lead-rtl-plain-0 %d\\n", AstryxAtLeadingEdgeOffsets(0, 0, 0, 1850, 370, true, false));
  printf("lead-rtl-mirrored-0 %d\\n", AstryxAtLeadingEdgeOffsets(0, 0, 0, 1850, 370, true, true));
  printf("lead-rtl-mirrored-mid %d\\n", AstryxAtLeadingEdgeOffsets(740, 0, 0, 1850, 370, true, true));
  printf("lead-rtl-mirrored-end %d\\n", AstryxAtLeadingEdgeOffsets(1480, 0, 0, 1850, 370, true, true));
  (void)N(ab);
  printf("lt-inline %d\\n", AstryxLargeTitleStateOf(54, 54, 52, 0, false, false));
  printf("lt-large %d\\n", AstryxLargeTitleStateOf(106, 54, 52, 0, false, false));
  printf("lt-search-collapsed %d\\n", AstryxLargeTitleStateOf(114, 54, 52, 60, true, true));
  printf("lt-search-large %d\\n", AstryxLargeTitleStateOf(166.7, 54, 52, 60, true, true));
  printf("lt-search-unmounted %d\\n", AstryxLargeTitleStateOf(114, 54, 52, 0, true, false));
  printf("lt-search-elsewhere-large %d\\n", AstryxLargeTitleStateOf(106, 54, 52, 0, true, true));
  printf("fs-root-unseen %d\\n", AstryxLargeTitleFirstShowEligible(true, true, -1));
  printf("fs-root-animated %d\\n", AstryxLargeTitleFirstShowEligible(true, true, 1));
  printf("fs-deep-link %d\\n", AstryxLargeTitleFirstShowEligible(true, false, 0));
  printf("fs-pushed %d\\n", AstryxLargeTitleFirstShowEligible(true, false, 1));
  printf("fs-unseen %d\\n", AstryxLargeTitleFirstShowEligible(true, false, -1));
  printf("fs-below-root %d\\n", AstryxLargeTitleFirstShowEligible(false, true, 0));
  printf("fs-below %d\\n", AstryxLargeTitleFirstShowEligible(false, false, 0));
  printf("held-in-target %d\\n", AstryxContentScrollStillHeld(true, true, false, true));
  printf("held-target-moved %d\\n", AstryxContentScrollStillHeld(true, true, false, false));
  printf("held-no-id %d\\n", AstryxContentScrollStillHeld(true, false, false, false));
  printf("held-fallback %d\\n", AstryxContentScrollStillHeld(true, true, true, false));
  printf("held-none %d\\n", AstryxContentScrollStillHeld(false, true, false, true));
  printf("changed-other-view %d\\n", AstryxContentScrollChanged(false, 12, 12));
  printf("changed-remounted %d\\n", AstryxContentScrollChanged(true, 12, 40));
  printf("changed-same %d\\n", AstryxContentScrollChanged(true, 12, 12));
  printf("sv-top %d\\n", AstryxStackReportsScrollViewChange(true, false));
  printf("sv-top-moving %d\\n", AstryxStackReportsScrollViewChange(true, true));
  printf("sv-below %d\\n", AstryxStackReportsScrollViewChange(false, false));
  return 0;
}
`;

function run(): Record<string, number> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'stack-decisions-'));
  try {
    const file = path.join(dir, 'decisions.c');
    fs.writeFileSync(
      file,
      `#include <stdbool.h>\n${stack}\n${gate}\n${fullWidth}\n${contentScroll}\n${screenLayout}\n${largeTitle}\n${HARNESS}`,
    );
    const binary = path.join(dir, 'decisions');
    execFileSync(compiler!, [
      '-std=c11',
      '-Wall',
      '-Werror',
      '-o',
      binary,
      file,
      '-lm',
    ]);
    const out = execFileSync(binary, {encoding: 'utf8'});
    return Object.fromEntries(
      out
        .trim()
        .split('\n')
        .map(line => {
          const [name, value] = line.split(' ');
          return [name!, Number(value)];
        }),
    );
  } finally {
    fs.rmSync(dir, {recursive: true, force: true});
  }
}

// AstryxStackChange: none 0, push 1, pop 2, replace 3, set 4. AstryxGateDecision: vertical 0, pop 1, scroll 2, edge 3.
describe('iOS stack host decisions', () => {
  it('the decision blocks are in the native sources', () => {
    expect(stack).toBeDefined();
    expect(gate).toBeDefined();
    expect(fullWidth).toBeDefined();
    expect(screenLayout).toBeDefined();
  });

  (compiler ? it : it.skip)(
    'below iOS 26: the full-width pan begins for a trailing horizontal drag; finishes past half or on a trailing fling',
    () => {
      const r = run();
      expect([
        r['fw-right'],
        r['fw-left'],
        r['fw-vertical'],
        r['fw-rtl-left'],
      ]).toEqual([1, 0, 0, 1]);
      expect([
        r['fw-progress-half'],
        r['fw-progress-back'],
        r['fw-progress-over'],
        r['fw-progress-rtl'],
        r['fw-progress-zero-width'],
      ]).toEqual([50, 0, 100, 50, 0]);
      expect([
        r['fw-finish-far'],
        r['fw-finish-fling'],
        r['fw-finish-rtl-fling'],
      ]).toEqual([1, 1, 1]);
      expect([r['fw-cancel-short'], r['fw-cancel-back-fling']]).toEqual([0, 0]);
    },
  );

  (compiler ? it : it.skip)(
    "back title: the screen's own, else the title of the screen below (even with its bar hidden), else UIKit's default",
    () => {
      const r = run();
      // AstryxBackTitleSource: custom 0, below 1, system 2.
      expect([
        r['back-custom'],
        r['back-custom-no-below'],
        r['back-below'],
        r['back-system'],
      ]).toEqual([0, 0, 1, 2]);
    },
  );

  (compiler ? it : it.skip)(
    "classifies the change from the actual stack to the router's",
    () => {
      const r = run();
      expect([r.same, r.push, r.pop1, r.pop2, r.replace]).toEqual([
        0, 1, 2, 2, 3,
      ]);
      // A new top that was already in the stack, a removal in the middle, a reorder, the first screen and an empty list
      // are one setViewControllers.
      expect([
        r['replace-with-below'],
        r['reset-middle'],
        r.reorder,
        r.first,
        r.empty,
      ]).toEqual([4, 4, 4, 1, 4]);
    },
  );

  (compiler ? it : it.skip)(
    'animates a push, pop or replace on screen, never a reset or the first screen',
    () => {
      const r = run();
      expect([r['anim-push'], r['anim-pop'], r['anim-replace']]).toEqual([
        1, 1, 1,
      ]);
      expect([r['anim-set'], r['anim-offscreen'], r['anim-first']]).toEqual([
        0, 0, 0,
      ]);
    },
  );

  (compiler ? it : it.skip)(
    'starts the content pop only for a mostly horizontal drag toward the trailing side',
    () => {
      const r = run();
      expect([
        r['dir-right'],
        r['dir-left'],
        r['dir-vertical'],
        r['dir-rtl-left'],
        r['dir-rtl-right'],
      ]).toEqual([1, 0, 0, 1, 0]);
    },
  );

  (compiler ? it : it.skip)(
    "hands a trailing drag at a scroll view's leading edge to the back swipe, any other horizontal drag to the scroll view",
    () => {
      const r = run();
      expect(r['gate-vertical']).toBe(0);
      expect([r['gate-edge-trailing'], r['gate-rtl-edge']]).toEqual([1, 1]);
      expect([
        r['gate-mid-trailing'],
        r['gate-edge-leading'],
        r['gate-edge-no-pop'],
      ]).toEqual([2, 2, 2]);
      expect([r['gate-always-mid'], r['gate-never-edge']]).toEqual([1, 2]);
    },
  );

  (compiler ? it : it.skip)(
    "honours each declared backGesture in both directions: always pops off the edge, atLeadingEdge only at it, never not at all; the strip stays the back swipe's",
    () => {
      const r = run();
      const POP = 1;
      const SCROLL = 2;
      const EDGE = 3;
      for (const dir of ['ltr', 'rtl']) {
        // A view that does not scroll horizontally is decided as one at its leading edge.
        expect([
          r[`policy-Always-${dir}-edge-trailing`],
          r[`policy-Always-${dir}-mid-trailing`],
        ]).toEqual([POP, POP]);
        expect([
          r[`policy-AtLeadingEdge-${dir}-edge-trailing`],
          r[`policy-AtLeadingEdge-${dir}-mid-trailing`],
        ]).toEqual([POP, SCROLL]);
        expect([
          r[`policy-Never-${dir}-edge-trailing`],
          r[`policy-Never-${dir}-mid-trailing`],
        ]).toEqual([SCROLL, SCROLL]);
        // A drag toward the leading side is never the back swipe's.
        for (const policy of ['Always', 'AtLeadingEdge', 'Never']) {
          expect([
            r[`policy-${policy}-${dir}-edge-leading`],
            r[`policy-${policy}-${dir}-mid-leading`],
          ]).toEqual([SCROLL, SCROLL]);
          expect(r[`strip-${policy}-${dir}`]).toBe(EDGE);
        }
      }
    },
  );

  (compiler ? it : it.skip)(
    'falls back to the screen-wide search when the named scroll target is not mounted, and looks again after a mount',
    () => {
      const r = run();
      // AstryxContentScrollSearch: in target 0, in screen 1. L9-D: a scrollViewNativeID with no mounted view must not leave
      // the screen with no content scroll view (no large-title collapse, scroll-edge effects or re-select-to-top).
      expect([r['cs-no-id'], r['cs-id-found'], r['cs-id-missing']]).toEqual([
        1, 0, 1,
      ]);
      expect([
        r['cs-target-pager'],
        r['cs-screen-pager'],
        r['cs-screen-vertical'],
      ]).toEqual([1, 0, 1]);
      expect([
        r['cs-again-empty'],
        r['cs-again-fallback-unchecked'],
        r['cs-again-fallback-checked'],
        r['cs-again-target-held'],
        r['cs-again-no-id'],
      ]).toEqual([1, 1, 0, 0, 0]);
      // A target that mounted without a scroll view showing content keeps the held fallback (UIKit and the screen agree);
      // with nothing held, no content scroll view until the next mount. (L2 review: the tail cleared UIKit's but kept ours.)
      expect([r['cs-miss-held'], r['cs-miss-none']]).toEqual([0, 1]);
    },
  );

  (compiler ? it : it.skip)(
    "takes React Native's right-to-left mirror off a vertical content scroll view only (the large title drew mirrored); horizontal ones keep it",
    () => {
      const r = run();
      expect([
        r['cs-mirror'],
        r['cs-mirror-identity'],
        r['cs-mirror-inverted'],
        r['cs-mirror-both'],
      ]).toEqual([1, 0, 0, 0]);
      expect([
        r['cs-unmirror-vertical'],
        r['cs-unmirror-not-mirrored'],
        r['cs-unmirror-bounces'],
        r['cs-unmirror-wide'],
        r['cs-unmirror-rounding'],
      ]).toEqual([1, 0, 0, 0, 1]);
    },
  );

  (compiler ? it : it.skip)(
    "starts an opaque header's content below the bar, as react-native-screens; glass, transparent, hidden and large-title bars keep it under",
    () => {
      const r = run();
      // A consumer app's Settings (solid headerStyle, no large title): the content ran under the bar, its ScrollView inset by the
      // bar's height and a full-height layout a bar's height past the screen's bottom.
      expect(r['lay-opaque']).toBe(0);
      expect([
        r['lay-glass'],
        r['lay-transparent'],
        r['lay-hidden'],
        r['lay-opaque-large'],
      ]).toEqual([1, 1, 1, 1]);
      // onBarEdge: once on appearance (even unchanged), then only on a move of at least half a point (the snap 168 → 116).
      expect([
        r['edge-first'],
        r['edge-appear-same'],
        r['edge-moved'],
        r['edge-down'],
        r['edge-same'],
      ]).toEqual([1, 1, 1, 1, 0]);
      // Followed frame by frame only while the content moved recently, the bar animates or a push/pop runs.
      expect([
        r['follow-recent'],
        r['follow-animating'],
        r['follow-transition'],
        r['follow-idle'],
      ]).toEqual([1, 1, 1, 0]);
      // A bar that keeps animating (glass material) stops being followed a second after the last trigger.
      expect(r['follow-looping-capped']).toBe(0);
      // toolbarHidesOnScroll: past the 8 pt slop down hides, up shows; within it nothing changes; top and end always show.
      expect([
        r['tb-down'],
        r['tb-small'],
        r['tb-up'],
        r['tb-up-small'],
        r['tb-top'],
        r['tb-end'],
      ]).toEqual([1, 0, 0, 1, 0, 0]);
    },
  );

  (compiler ? it : it.skip)(
    "reads the leading edge from the offset in the scroll view's own direction: React Native's mirrored right-to-left scroll view is at its leading edge at offset 0",
    () => {
      const r = run();
      expect([r['lead-ltr-0'], r['lead-ltr-mid']]).toEqual([1, 0]);
      // A plain (unmirrored) scroll view under right-to-left: the leading (right) edge is the end of the range.
      expect([r['lead-rtl-plain-end'], r['lead-rtl-plain-0']]).toEqual([1, 0]);
      // Fabric's scroll view draws itself mirrored under right-to-left: offset 0 is the visual right edge.
      expect([
        r['lead-rtl-mirrored-0'],
        r['lead-rtl-mirrored-mid'],
        r['lead-rtl-mirrored-end'],
      ]).toEqual([1, 0, 0]);
    },
  );

  (compiler ? it : it.skip)(
    'counts a pager as horizontal with a fractional-point height difference, not a vertical list',
    () => {
      const r = run();
      expect([r['horiz-pager'], r['horiz-fraction']]).toEqual([1, 1]);
      expect([
        r['horiz-vertical-list'],
        r['horiz-both'],
        r['horiz-disabled'],
      ]).toEqual([0, 0, 0]);
    },
  );

  (compiler ? it : it.skip)(
    'fails a recognizer that waits for the gate, Possible or Began-but-held, never one already running',
    () => {
      const r = run();
      // Round 5's regression: a pager's pan that passed its threshold in the gate's deciding event reported Began and was
      // skipped, so it won over the pop (and the pop over a pager scrolled off its edge).
      expect([r['fail-possible'], r['fail-began-held']]).toEqual([1, 1]);
      expect([r['fail-changed'], r['fail-failed'], r['fail-disabled']]).toEqual(
        [0, 0, 0],
      );
    },
  );

  (compiler ? it : it.skip)(
    'gives a drag from the edge strip to the back swipe only when it goes toward the trailing side',
    () => {
      const r = run();
      // A trailing drag from the strip pops whatever the scroll view shows; a leftward one scrolls, a vertical one is
      // vertical, and with no pop able to begin the scroll view keeps it.
      expect([
        r['strip-trailing-mid'],
        r['strip-leading'],
        r['strip-vertical'],
        r['strip-no-pop'],
      ]).toEqual([3, 2, 0, 2]);
    },
  );

  (compiler ? it : it.skip)(
    'counts a system search field inside the bar when it judges the first-show large title',
    () => {
      const r = run();
      // AstryxLargeTitleState: collapsed 0, shown 1, decide later 2. Inline 54 and large 106 without a field; with an in-bar
      // field the collapsed bar is 114 and the large one 166.7; a field not in the window yet waits for a later layout; a
      // field outside the bar (iOS 26 bottom toolbar) adds nothing.
      expect([r['lt-inline'], r['lt-large']]).toEqual([0, 1]);
      expect([r['lt-search-collapsed'], r['lt-search-large']]).toEqual([0, 1]);
      expect([
        r['lt-search-unmounted'],
        r['lt-search-elsewhere-large'],
      ]).toEqual([2, 1]);
    },
  );

  (compiler ? it : it.skip)(
    'gives the first-show large-title expand to the top screen when it is the root or first appeared without an animation',
    () => {
      const r = run();
      // AstryxLargeTitleFirstShowEligible: 1 expand, 0 never, -1 look again on a later layout. A tab's root always; a
      // cold-start deep link's top screen (appeared without an animation) too; an animated push is UIKit's; a screen
      // below the top never.
      expect([r['fs-root-unseen'], r['fs-root-animated']]).toEqual([1, 1]);
      expect([r['fs-deep-link'], r['fs-pushed'], r['fs-unseen']]).toEqual([
        1, 0, -1,
      ]);
      expect([r['fs-below-root'], r['fs-below']]).toEqual([0, 0]);
    },
  );

  (compiler ? it : it.skip)(
    "reports a new content scroll view of the settled top screen to the tabs host, never a covered screen's or one mid-transition",
    () => {
      const r = run();
      // The top screen's scroll target moved to another list (a feed switch): the tabs host follows the new one at once.
      // During a push or pop the settled transition re-reads it; a screen below the top is not the tab's page.
      expect([r['sv-top'], r['sv-top-moving'], r['sv-below']]).toEqual([
        1, 0, 0,
      ]);
    },
  );

  (compiler ? it : it.skip)(
    'looks for the content scroll view again when the scroll target moved to another list, and counts a re-mounted list as a change',
    () => {
      const r = run();
      // A feed switch moves the screen's scroll target id from one list to the other: the held list is no longer in the
      // target, so the screen looks again. A fallback and a screen without an id keep what they hold.
      expect([r['held-in-target'], r['held-target-moved']]).toEqual([1, 0]);
      expect([r['held-no-id'], r['held-fallback'], r['held-none']]).toEqual([
        1, 1, 0,
      ]);
      // The engine recycles a list's views: the same UIScrollView mounted for another list has a new React tag.
      expect([
        r['changed-other-view'],
        r['changed-remounted'],
        r['changed-same'],
      ]).toEqual([1, 1, 0]);
    },
  );
});

// Copyright (c) Meta Platforms, Inc. and affiliates.

// Type-level rules of the internal motion values (src/internal/motion): each `@ts-expect-error` line must fail to
// compile (tsc reports an unused directive otherwise), so `npm run typecheck` proves JavaScript cannot read a value or
// listen to it, a derived value cannot be written, a layout slot takes no motion value and kinds do not mix. No runtime.
import {Animated} from 'react-native';
import {
  add,
  animate,
  attachMotionEvent,
  createMotionValue,
  interpolate,
  interpolateAngle,
  interpolateColor,
  motionAsAnimated,
  motionFromAnimated,
  motionStyle,
  stopMotion,
  useMotionGestureView,
  useMotionScroll,
  useMotionTarget,
} from './motion';
import type {MotionRoot, MotionTransition, MotionValue} from './motion';

declare const root: MotionRoot;
declare const host: unknown;
declare const transition: MotionTransition;
declare const offColor: string;
declare const followed: ReturnType<typeof useMotionTarget>;
/** Takes any value (a use that keeps an expression from being unused). */
declare function consume(value: unknown): void;
declare const onColor: string;

const fade = interpolate(root, {inputRange: [0, 1], outputRange: [1, 0]});
const turn = interpolateAngle(root, {
  inputRange: [0, 1],
  outputRange: ['0deg', '90deg'],
});
const tint = interpolateColor(root, {
  inputRange: [0, 1],
  outputRange: [offColor, onColor],
});

export function readsAndListeners(): void {
  // prettier-ignore
  // @ts-expect-error A motion value has no JavaScript read.
  consume(root.value);
  // prettier-ignore
  // @ts-expect-error Nor a listener.
  root.addListener(() => undefined);
  // prettier-ignore
  // @ts-expect-error Nor a JavaScript write.
  root.setValue(1);
  // prettier-ignore
  // @ts-expect-error A derived value neither.
  consume(fade.__getValue());
}

export function styleSlots(): void {
  // Animatable slots take their kind.
  motionStyle({
    opacity: fade,
    backgroundColor: tint,
    borderRadius: root,
    transform: [{translateY: root}, {rotate: turn}, {scale: 1.5}],
  });
  // prettier-ignore
  // @ts-expect-error A layout slot takes no motion value (the 0.88 native driver cannot move layout).
  motionStyle({width: root});
  // prettier-ignore
  // @ts-expect-error Nor a static value: motionStyle holds motion slots only (static ones go in the style beside it).
  motionStyle({height: 40});
  // prettier-ignore
  // @ts-expect-error Margins neither.
  motionStyle({marginTop: root});
  // prettier-ignore
  // @ts-expect-error A colour is not an opacity.
  motionStyle({opacity: tint});
  // prettier-ignore
  // @ts-expect-error A number is not a colour.
  motionStyle({backgroundColor: root});
  // prettier-ignore
  // @ts-expect-error A rotation takes an angle, not a number.
  motionStyle({transform: [{rotate: root}]});
  // prettier-ignore
  // @ts-expect-error One key per transform entry.
  motionStyle({transform: [{translateX: root, translateY: root}]});
  // prettier-ignore
  // @ts-expect-error A transform the native driver does not move.
  motionStyle({transform: [{matrix: [1, 0, 0, 1]}]});
}

export function kinds(): void {
  add(root, fade);
  add(2, root);
  // prettier-ignore
  // @ts-expect-error Two constants make no motion value.
  add(1, 2);
  // prettier-ignore
  // @ts-expect-error An angle is not a number operand.
  add(root, turn);
  // prettier-ignore
  // @ts-expect-error A colour cannot be interpolated again.
  interpolate(tint, {inputRange: [0, 1], outputRange: [0, 1]});
  // prettier-ignore
  // @ts-expect-error An angle range needs deg or rad units.
  interpolateAngle(root, {inputRange: [0, 1], outputRange: ['0', '90']});
  const derived: MotionValue<'number'> = fade;
  // prettier-ignore
  // @ts-expect-error A derived value is no root.
  const written: MotionRoot = derived;
  consume(written);
}

export function writes(): void {
  animate(root, 1, transition);
  animate(root, 0, transition, (finished: boolean, value: number) => {
    consume(finished);
    consume(value);
  });
  stopMotion(root, (value: number) => consume(value));
  attachMotionEvent(host, 'onDragFrame', {x: root});
  attachMotionEvent(host, 'onScroll', {contentOffset: {y: root}});
  // prettier-ignore
  // @ts-expect-error Only a root is written.
  animate(fade, 1, transition);
  // prettier-ignore
  // @ts-expect-error A transition is data from useMotionTransitions, not React Native's config.
  animate(root, 1, {toValue: 1, useNativeDriver: false});
  // prettier-ignore
  // @ts-expect-error A native event writes roots only.
  attachMotionEvent(host, 'onDragFrame', {x: fade});
  // prettier-ignore
  // @ts-expect-error A value that follows a target is no root.
  animate(followed, 0, transition);
}

export function adapters(): void {
  const node = motionAsAnimated(fade);
  consume(node.interpolate({inputRange: [0, 1], outputRange: [0, 1]}));
  // prettier-ignore
  // @ts-expect-error The adapter's node is read-only.
  motionAsAnimated(root).setValue(1);
  const scroll = motionFromAnimated(new Animated.Value(0));
  interpolate(scroll, {inputRange: [0, 1], outputRange: [0, 1]});
  // prettier-ignore
  // @ts-expect-error A wrapped Animated value is not written here.
  animate(scroll, 1, transition);
}

export function useSources(): void {
  useMotionScroll({y: root});
  // prettier-ignore
  // @ts-expect-error A scroll offset writes roots only.
  useMotionScroll({y: fade});
  const view = useMotionGestureView({y: root});
  view.snapTo({index: 1});
  motionStyle({transform: [{translateY: view.values.y ?? 0}]});
  // prettier-ignore
  // @ts-expect-error A gesture view's values have no JavaScript write.
  view.values.y?.setValue(1);
  // prettier-ignore
  // @ts-expect-error Nor a read.
  consume(view.values.progress?.__getValue());
  // prettier-ignore
  // @ts-expect-error Nor are they roots another source could write.
  animate(view.values.y, 0, transition);
  // prettier-ignore
  // @ts-expect-error A gesture view writes roots only.
  useMotionGestureView({progress: fade});
}

export const made: MotionRoot = createMotionValue(0);

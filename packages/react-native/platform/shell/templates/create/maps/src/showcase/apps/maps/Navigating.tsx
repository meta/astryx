// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The navigating chrome (the sheet slides away): a banner card at the top with the next turn, its distance and street,
 * and a "Next step" button that advances the mock trip; a bottom card with the remaining time, distance and arrival
 * time, and End (destructive) to leave navigation. The banner's instruction is the screen's one heading.
 */
import React from 'react';
import {View} from 'react-native';
import {
  Button,
  Card,
  Heading,
  HStack,
  IconButton,
  Text,
  useAstryx,
  useInsets,
} from '@astryxdesign/react-native';
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {TurnGlyph} from './_standins/TurnGlyph';
import {arrivalTime, distanceText, stepText} from './format';
import {travelMinutes} from './geo';
import type {Route} from './geo';
import {transitLineFor} from './panels';
import {STRINGS} from './strings';
import {useMapsStyles} from './styles';

export interface NavigatingProps {
  route: Route;
  destination: string;
  stepIndex: number;
  onNext: () => void;
  onEnd: () => void;
}

export function Navigating({
  route,
  destination,
  stepIndex,
  onNext,
  onEnd,
}: NavigatingProps): React.JSX.Element {
  const a = useAstryx();
  const s = useMapsStyles();
  const insets = useInsets();
  const steps = route.steps;
  // The banner shows the instruction coming up: the one after the leg in progress.
  const current = steps[stepIndex]!;
  const upcoming = steps[Math.min(steps.length - 1, stepIndex + 1)]!;
  const isArrived = current.turn === 'arrive';
  const remaining = steps
    .slice(stepIndex)
    .reduce((sum, step) => sum + step.blocks, 0);
  const turnsLeft = steps
    .slice(stepIndex + 1)
    .filter(step => step.turn === 'left' || step.turn === 'right').length;
  const minutes = isArrived
    ? 0
    : travelMinutes(route.mode, remaining, turnsLeft);
  const instruction = isArrived
    ? STRINGS.arrived
    : stepText(upcoming, destination, route.mode, transitLineFor(upcoming));
  return (
    <>
      <View
        style={[s.banner, {top: insets.top + a.tokens.space.s2}]}
        testID="maps-nav-banner">
        <Card elevation="high" padding={3}>
          {/* Library stacks: a content-width button outside one sits at the row's top, not its centre. */}
          <HStack vAlign="center" gap={3}>
            <View style={s.turnGlyph}>
              <TurnGlyph
                turn={isArrived ? 'arrive' : upcoming.turn}
                size="lg"
              />
            </View>
            <View style={s.bannerWords}>
              {isArrived ? null : (
                <Text type="label" color="secondary">
                  {formatMessage(STRINGS.thenIn, {
                    distance: distanceText(current.blocks),
                  })}
                </Text>
              )}
              <Heading level={1} weight="bold">
                {instruction}
              </Heading>
            </View>
            {isArrived ? null : (
              <IconButton
                id="maps-nav-next"
                label={STRINGS.nextStep}
                icon="chevronRight"
                variant="secondary"
                size="md"
                onClick={onNext}
              />
            )}
          </HStack>
        </Card>
      </View>
      <View
        style={[s.bottomBar, {bottom: insets.bottom + a.tokens.space.s2}]}
        testID="maps-nav-bottom">
        <Card elevation="high" padding={3}>
          <HStack vAlign="center" gap={3}>
            <View style={s.bannerWords}>
              <Text type="large" weight="bold" hasTabularNumbers>
                {formatMessage(STRINGS.eta, {minutes})}
              </Text>
              <Text type="supporting" color="secondary">
                {formatMessage(STRINGS.arrivalLine, {
                  distance: distanceText(remaining),
                  time: arrivalTime(minutes),
                })}
              </Text>
            </View>
            <Button
              id="maps-nav-end"
              label={STRINGS.end}
              variant="destructive"
              onClick={onEnd}
            />
          </HStack>
        </Card>
      </View>
    </>
  );
}

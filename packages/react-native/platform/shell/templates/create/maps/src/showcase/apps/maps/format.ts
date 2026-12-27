// Copyright (c) Meta Platforms, Inc. and affiliates.

// Words built from data for the Maps app: times at the fixed clock, distances, hours lines, step instructions.
import {formatMessage} from '@astryxdesign/react-native/i18n';
import {NOW_MINUTES, openState} from './data';
import type {Hours, Place} from './data';
import {miles, MILES_PER_BLOCK} from './geo';
import type {RouteStep, TravelMode} from './geo';
import {CATEGORY_LABELS, STRINGS} from './strings';

/** "6:30 PM" for minutes after midnight (12-hour clock, the app's mock locale). */
export function clockTime(minutes: number): string {
  const total = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const h24 = Math.floor(total / 60);
  const mm = String(total % 60).padStart(2, '0');
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  return formatMessage(h24 < 12 ? STRINGS.timeAm : STRINGS.timePm, {h, mm});
}

export function distanceText(blocks: number): string {
  return formatMessage(STRINGS.distanceMiles, {
    miles: Math.max(MILES_PER_BLOCK, miles(blocks)).toFixed(1),
  });
}

/** The hours line at the fixed clock: "Open until 10:00 PM", "Closes 6:30 PM", "Opens 7:00 AM", "Open 24 hours". */
export function hoursText(hours: Hours): string {
  switch (openState(hours)) {
    case 'allDay':
      return STRINGS.open24;
    case 'open':
      return formatMessage(STRINGS.openUntil, {time: clockTime(hours.closes!)});
    case 'closingSoon':
      return formatMessage(STRINGS.closesSoonAt, {
        time: clockTime(hours.closes!),
      });
    case 'closed':
      return formatMessage(STRINGS.opensAt, {time: clockTime(hours.opens!)});
  }
}

export function hoursRange(hours: Hours): string {
  if (hours.opens === null || hours.closes === null) {
    return STRINGS.open24;
  }
  return formatMessage(STRINGS.hoursRange, {
    opens: clockTime(hours.opens),
    closes: clockTime(hours.closes),
  });
}

export function resultLine(place: Place): string {
  return formatMessage(STRINGS.resultLine, {
    category: CATEGORY_LABELS[place.category],
    distance: distanceText(place.blocksAway),
    hours: hoursText(place.hours),
  });
}

export function categoryLine(place: Place): string {
  return formatMessage(STRINGS.categoryLine, {
    category: CATEGORY_LABELS[place.category],
    distance: distanceText(place.blocksAway),
  });
}

/** A step's instruction. Transit legs along a line read as a ride. */
export function stepText(
  step: RouteStep,
  destination: string,
  mode: TravelMode,
  transitLine?: string,
): string {
  switch (step.turn) {
    case 'arrive':
      return formatMessage(STRINGS.stepArrive, {name: destination});
    case 'start':
      if (mode === 'transit' && transitLine) {
        return formatMessage(STRINGS.stepTransit, {
          line: transitLine,
          street: step.street,
        });
      }
      return formatMessage(STRINGS.stepStart, {
        heading: STRINGS.headings[step.heading],
        street: step.street,
      });
    case 'left':
      return formatMessage(STRINGS.stepLeft, {street: step.street});
    case 'right':
      return formatMessage(STRINGS.stepRight, {street: step.street});
    case 'straight':
      if (mode === 'transit' && transitLine) {
        return formatMessage(STRINGS.stepTransit, {
          line: transitLine,
          street: step.street,
        });
      }
      return formatMessage(STRINGS.stepStraight, {street: step.street});
  }
}

export const arrivalTime = (minutes: number): string =>
  clockTime(NOW_MINUTES + minutes);

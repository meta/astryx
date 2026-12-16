// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The iOS placeholder/range pill (ios/datePicker/AstryxDatePickerView.swift) follows Dynamic Type: Jest cannot run
 * UIKit, so this reads the Swift source for the three parts the behaviour needs (verified by hand on the simulator with
 * a text-size change). The title font is resolved per configuration update from the button's traits, the view listens
 * for content-size changes (iOS 17 trait registration; traitCollectionDidChange before it), and a change re-runs the
 * configuration and the layout (which reports the new size to JS).
 */
import {readFileSync} from 'fs';
import {join} from 'path';

const SWIFT = readFileSync(
  join(__dirname, '..', '..', 'ios', 'controls', 'AstryxDatePickerView.swift'),
  'utf8',
);

describe('iOS pill Dynamic Type', () => {
  it('resolves the title font on every configuration update, from the button’s traits (not once at apply)', () => {
    expect(SWIFT).toMatch(
      /titleTextAttributesTransformer = UIConfigurationTextAttributesTransformer/,
    );
    expect(SWIFT).toMatch(
      /UIFont\.preferredFont\(forTextStyle: \.body, compatibleWith: button\?\.traitCollection\)/,
    );
    expect(SWIFT).not.toMatch(
      /title\.font = UIFont\.preferredFont\(forTextStyle: \.body\)/,
    );
  });

  it('listens for text-size changes and re-runs the pill configuration and the layout', () => {
    expect(SWIFT).toMatch(
      /registerForTraitChanges\(\[UITraitPreferredContentSizeCategory\.self\]\)/,
    );
    expect(SWIFT).toMatch(
      /previous\?\.preferredContentSizeCategory != traitCollection\.preferredContentSizeCategory/,
    );
    const handler =
      /private func contentSizeCategoryDidChange\(\) \{([\s\S]*?)\n {2}\}/.exec(
        SWIFT,
      )?.[1] ?? '';
    expect(handler).toContain('pill?.setNeedsUpdateConfiguration()');
    expect(handler).toContain('setNeedsLayout()');
  });
});

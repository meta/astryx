// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file RubyAnnotation.test.tsx
 * @input Uses React Testing Library, RubyAnnotation
 * @output Tests for RubyAnnotation component
 */

import {render, screen} from '@testing-library/react';
import {describe, it, expect} from 'vitest';
import {RubyAnnotation, segmentsToText} from './RubyAnnotation';

const pinyin = [
  {text: '第', reading: 'dì'},
  {text: '一', reading: 'yī'},
  {text: '回', reading: 'huí'},
];

describe('RubyAnnotation', () => {
  it('renders per-character ruby with readings in rt', () => {
    const {container} = render(
      <RubyAnnotation segments={pinyin} annotationLang="zh-Latn" />,
    );
    expect(container.querySelectorAll('ruby')).toHaveLength(3);
    const rts = container.querySelectorAll('rt');
    expect(Array.from(rts, rt => rt.textContent)).toEqual(['dì', 'yī', 'huí']);
    rts.forEach(rt => expect(rt).toHaveAttribute('lang', 'zh-Latn'));
  });

  it('renders unannotated segments as plain text', () => {
    const {container} = render(
      <RubyAnnotation
        segments={[{text: '東京', reading: 'とうきょう'}, {text: '。'}]}
      />,
    );
    expect(container.querySelectorAll('ruby')).toHaveLength(1);
    expect(container.textContent).toContain('。');
  });

  it('hasReadings=false renders plain base text', () => {
    const {container} = render(
      <RubyAnnotation segments={pinyin} hasReadings={false} />,
    );
    expect(container.querySelector('ruby')).toBeNull();
    expect(screen.getByText('第一回')).toBeInTheDocument();
  });

  it('annotationRatio sizes the readings', () => {
    const {container} = render(
      <RubyAnnotation segments={pinyin} annotationRatio={0.65} />,
    );
    const rts = container.querySelectorAll('rt');
    expect(rts).toHaveLength(3);
    rts.forEach(rt => expect(rt.getAttribute('style')).toContain('0.65em'));
  });

  it('carries the theme targets on the root and each reading', () => {
    const {container} = render(<RubyAnnotation segments={pinyin} />);
    expect(container.firstChild).toHaveClass('astryx-ruby-annotation');
    container
      .querySelectorAll('rt')
      .forEach(rt => expect(rt).toHaveClass('astryx-ruby-annotation-text'));
  });

  it('segmentsToText concatenates base text', () => {
    expect(segmentsToText(pinyin)).toBe('第一回');
  });
});

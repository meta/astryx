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

  it('showRuby=false renders plain base text', () => {
    const {container} = render(
      <RubyAnnotation segments={pinyin} showRuby={false} />,
    );
    expect(container.querySelector('ruby')).toBeNull();
    expect(screen.getByText('第一回')).toBeInTheDocument();
  });

  it('falls back to surface when segments is empty', () => {
    render(<RubyAnnotation segments={[]} surface="第一回" />);
    expect(screen.getByText('第一回')).toBeInTheDocument();
  });

  it('annotationRatio sets the sizing-policy CSS variable', () => {
    const {container} = render(
      <RubyAnnotation segments={pinyin} annotationRatio={0.65} />,
    );
    const root = container.firstChild as HTMLElement;
    expect(root.style.getPropertyValue('--astryx-ruby-annotation-ratio')).toBe(
      '0.65',
    );
  });

  it('reflects position for theme targeting', () => {
    const {container} = render(
      <RubyAnnotation segments={pinyin} position="inter-character" />,
    );
    const root = container.firstChild as HTMLElement;
    expect(root.className).toContain('astryx-ruby-annotation');
    expect(root).toHaveAttribute('data-position', 'inter-character');
  });

  it('segmentsToText concatenates base text', () => {
    expect(segmentsToText(pinyin)).toBe('第一回');
  });
});

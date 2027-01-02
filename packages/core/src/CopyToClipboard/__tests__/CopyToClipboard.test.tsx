// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, it, expect, vi, beforeEach} from 'vitest';
import {act, render, screen, fireEvent} from '@testing-library/react';
import {CopyToClipboard} from '../CopyToClipboard';

describe('CopyToClipboard', () => {
  beforeEach(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {writeText: vi.fn().mockResolvedValue(undefined)},
      configurable: true,
      writable: true,
    });
  });

  it('renders an icon-only button named by the label prop', () => {
    render(<CopyToClipboard text="Hello World" label="Copy greeting" />);

    const button = screen.getByRole('button', {name: 'Copy greeting'});
    expect(button).toBeInTheDocument();
  });

  it('keeps the label as the name and describes the button with the tooltip', () => {
    render(
      <CopyToClipboard
        text="Hello World"
        label="Copy greeting"
        tooltip="Copy the greeting"
      />,
    );

    const button = screen.getByRole('button', {name: 'Copy greeting'});
    expect(button).toHaveAccessibleDescription('Copy the greeting');
  });

  it('writes the text prop to the clipboard on click', async () => {
    render(
      <CopyToClipboard
        text="npm install @astryxdesign/core"
        label="Copy install command"
      />,
    );

    fireEvent.click(screen.getByRole('button', {name: 'Copy install command'}));

    await vi.waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
        'npm install @astryxdesign/core',
      );
    });
  });

  it('swaps the accessible name to the copied confirmation after a successful copy', async () => {
    render(<CopyToClipboard text="Hello World" label="Copy greeting" />);

    fireEvent.click(screen.getByRole('button', {name: 'Copy greeting'}));

    expect(
      await screen.findByRole('button', {name: 'Copied'}),
    ).toBeInTheDocument();
  });

  it('calls onCopy after a successful copy and skips it on a rejection', async () => {
    const onCopy = vi.fn();
    render(
      <CopyToClipboard
        text="Hello World"
        label="Copy greeting"
        onCopy={onCopy}
      />,
    );

    fireEvent.click(screen.getByRole('button', {name: 'Copy greeting'}));
    await screen.findByRole('button', {name: 'Copied'});
    expect(onCopy).toHaveBeenCalledTimes(1);

    (
      navigator.clipboard.writeText as ReturnType<typeof vi.fn>
    ).mockRejectedValueOnce(new Error('denied'));
    // The copied window is still active, so the accessible name is still the
    // copied confirmation for this second click.
    fireEvent.click(screen.getByRole('button', {name: 'Copied'}));
    await vi.waitFor(() =>
      expect(navigator.clipboard.writeText).toHaveBeenCalledTimes(2),
    );
    await act(async () => {});
    expect(onCopy).toHaveBeenCalledTimes(1);
  });

  it('names and announces a failed write', async () => {
    const onCopy = vi.fn();
    render(
      <CopyToClipboard
        text="Hello World"
        label="Copy greeting"
        onCopy={onCopy}
      />,
    );
    (
      navigator.clipboard.writeText as ReturnType<typeof vi.fn>
    ).mockRejectedValueOnce(new Error('denied'));

    fireEvent.click(screen.getByRole('button', {name: 'Copy greeting'}));

    expect(
      await screen.findByRole('button', {
        name: 'Failed to copy value to clipboard.',
      }),
    ).toBeInTheDocument();
    expect(onCopy).not.toHaveBeenCalled();
  });

  it('passes isDisabled to the underlying button', () => {
    render(
      <CopyToClipboard text="Hello World" label="Copy greeting" isDisabled />,
    );

    expect(screen.getByRole('button', {name: 'Copy greeting'})).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });
});

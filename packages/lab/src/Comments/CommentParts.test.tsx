// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file CommentParts.test.tsx
 * @input RenderSlot and caller render functions
 * @output Tests that RenderSlot passes its props and gives a component passed
 *   as a render function its own hooks
 * @position Testing; validates CommentParts.tsx
 */

import {useState} from 'react';
import {render, screen} from '@testing-library/react';
import {describe, expect, it} from 'vitest';
import {RenderSlot} from './CommentParts';

function Greeting({name}: {name: string}) {
  const [greeting] = useState('Hello');
  return <span data-testid="greeting">{`${greeting}, ${name}`}</span>;
}

function Host({isShown, name}: {isShown: boolean; name: string}) {
  const [label] = useState('Slot host');
  return (
    <section aria-label={label}>
      {isShown ? <RenderSlot render={Greeting} props={{name}} /> : null}
    </section>
  );
}

describe('RenderSlot', () => {
  it('passes its props to the render function and shows the result', () => {
    render(
      <RenderSlot
        render={({name}: {name: string}) => name}
        props={{name: 'Maya'}}
      />,
    );
    expect(screen.getByText('Maya')).toBeTruthy();
  });

  it('gives a component with hooks its own fiber as the slot comes and goes', () => {
    const {rerender} = render(<Host isShown={false} name="Maya" />);
    expect(screen.queryByTestId('greeting')).toBeNull();
    rerender(<Host isShown name="Maya" />);
    expect(screen.getByTestId('greeting').textContent).toBe('Hello, Maya');
    rerender(<Host isShown name="Noah" />);
    expect(screen.getByTestId('greeting').textContent).toBe('Hello, Noah');
    rerender(<Host isShown={false} name="Noah" />);
    expect(screen.queryByTestId('greeting')).toBeNull();
    expect(screen.getByRole('region', {name: 'Slot host'})).toBeTruthy();
  });
});

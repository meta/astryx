// Copyright (c) Meta Platforms, Inc. and affiliates.

// The helpers in test/sourceText.ts that the source-reading tests (pressProps) judge a read by.
import {blankCode, unitAround} from '../../test/sourceText';

const unit = (text: string, needle: string) => {
  const code = blankCode(text);
  const [start, end] = unitAround(code, code.indexOf(needle));
  return text.slice(start, end).replace(/\s+/g, ' ').trim();
};

describe('unitAround', () => {
  it('a statement wrapped over lines is the same unit as on one line', () => {
    const one =
      'const a = 1;\nconst press = pressHandler(item.onPress, item.onClick);\nconst b = 2;';
    const wrapped =
      'const a = 1;\nconst press = pressHandler(\n  item.onPress,\n  item.onClick,\n);\nconst b = 2;';
    expect(unit(one, 'item.onClick')).toBe(
      'const press = pressHandler(item.onPress, item.onClick)',
    );
    expect(unit(wrapped, 'item.onClick')).toBe(
      'const press = pressHandler( item.onPress, item.onClick, )',
    );
  });

  it('a block that closes ends the statement before it; a function body is its own container', () => {
    const text =
      'function f(props: P): R {\n  if (x) {\n    use(props.onPress);\n  }\n  return props.onClick ?? null;\n}';
    expect(unit(text, 'props.onClick')).toBe('return props.onClick ?? null');
  });

  it('a JSX attribute value and an array element are their own units; strings and comments are not code', () => {
    const jsx = '<A onPress={a.onPress} />;\n<B\n  onClick={b.onClick}\n/>;';
    expect(unit(jsx, 'b.onClick')).toBe('onClick={b.onClick}');
    expect(unit('<P onPress={item.onClick} disabled />;', 'item.onClick')).toBe(
      'onPress={item.onClick}',
    );
    const list =
      "const items = [\n  {label: 'x', onPress: x.onPress},\n  {label: 'y', onClick: y.onClick},\n];";
    expect(unit(list, 'y.onClick')).toBe("{label: 'y', onClick: y.onClick}");
    expect(
      unit("const s = '{';\n// }\nconst t = q.onClick;", 'q.onClick'),
    ).toBe('const t = q.onClick');
  });
});

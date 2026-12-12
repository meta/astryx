// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Engine-independent cost checks for the parsers and scanners that run on a device.
 *
 * `charactersCopied`: V8 (Jest, Node) answers `str.slice(i)` with a cheap view into the string, but Hermes copies it, so a
 * scanner that slices off the rest of its input per token is linear under Jest and quadratic on a phone (the CodeBlock
 * lexer, 2026-11-10: a 5,000-line fence mounted in 3 s on the iPhone Air simulator). Jest's timing proves nothing about
 * that; counting the characters `slice`, `substring` and `substr` return does, on any engine: a scanner that copies each
 * token once copies about its input's length, one that copies the rest per token copies ~n²/2. It does not see `+=`,
 * `trim`, `replace`, `split` or `match`: a test built on it guards slices only.
 *
 * `growthExponent`: for work that is quadratic on every engine (a scan to the end per bracket, a splice per match), the
 * least-squares slope of log(time) on log(size), each size's time the fastest of a few runs. Linear work fits ~1,
 * quadratic ~2.
 */

type Copier = 'slice' | 'substring' | 'substr';
const COPIERS: readonly Copier[] = ['slice', 'substring', 'substr'];

/** The characters every `String.prototype.slice` / `substring` / `substr` call returns while `run` runs. */
export function charactersCopied(run: () => unknown): number {
  const proto = String.prototype as unknown as Record<
    Copier,
    (...args: unknown[]) => string
  >;
  const originals = COPIERS.map(name => proto[name]);
  let total = 0;
  COPIERS.forEach((name, index) => {
    const original = originals[index] as (...args: unknown[]) => string;
    proto[name] = function (this: string, ...args: unknown[]): string {
      const out = original.apply(this, args);
      total += out.length;
      return out;
    };
  });
  try {
    run();
  } finally {
    COPIERS.forEach((name, index) => {
      proto[name] = originals[index] as (...args: unknown[]) => string;
    });
  }
  return total;
}

/** The time exponent k in time ∝ sizeᵏ of `run(input(size))` over `sizes` (each the fastest of `rounds`, after a warm-up). */
export function growthExponent<T>(
  sizes: readonly number[],
  input: (size: number) => T,
  run: (value: T) => unknown,
  rounds = 5,
): number {
  const points = sizes.map(size => {
    const value = input(size);
    run(value);
    let best = Infinity;
    for (let round = 0; round < rounds; round += 1) {
      const start = performance.now();
      run(value);
      best = Math.min(best, performance.now() - start);
    }
    // A floor of 0.05 ms keeps timer resolution from flattening or steepening the slope.
    return [Math.log(size), Math.log(Math.max(best, 0.05))] as const;
  });
  const mean = (values: number[]) =>
    values.reduce((sum, value) => sum + value, 0) / values.length;
  const mx = mean(points.map(([x]) => x));
  const my = mean(points.map(([, y]) => y));
  const sxy = points.reduce((sum, [x, y]) => sum + (x - mx) * (y - my), 0);
  const sxx = points.reduce((sum, [x]) => sum + (x - mx) ** 2, 0);
  return sxy / sxx;
}

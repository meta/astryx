// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file pathkit-wasm.d.ts
 * @output The types of the parts of pathkit-wasm that outline.ts uses
 * @position TopoIcon playground upload; the package has no types of its own
 */

declare module 'pathkit-wasm' {
  /** One value of an enum that the module owns. */
  type EnumValue = object;

  export interface SkPath {
    /** Frees the memory of the path. The garbage collector does not. */
    delete: () => void;
    setFillType: (type: EnumValue) => void;
    toSVGString: () => string;
    computeTightBounds: () => {
      fLeft: number;
      fTop: number;
      fRight: number;
      fBottom: number;
    };
    transform: (...matrix: number[]) => SkPath;
    rect: (x: number, y: number, width: number, height: number) => SkPath;
    /** These change the path. They return null when they fail. */
    stroke: (options: {
      width: number;
      cap: EnumValue;
      join: EnumValue;
      miter_limit: number;
    }) => SkPath | null;
    op: (other: SkPath, operation: EnumValue) => SkPath | null;
    simplify: () => SkPath | null;
  }

  export interface PathKit {
    NewPath: () => SkPath;
    FromSVGString: (d: string) => SkPath | null;
    FillType: Record<'WINDING' | 'EVENODD', EnumValue>;
    PathOp: Record<'UNION' | 'INTERSECT', EnumValue>;
    StrokeCap: Record<'BUTT' | 'ROUND' | 'SQUARE', EnumValue>;
    StrokeJoin: Record<'MITER' | 'ROUND' | 'BEVEL', EnumValue>;
  }

  export default function init(options?: {
    locateFile?: (file: string) => string;
    /** The module itself, for a test that has no server. */
    wasmBinary?: Uint8Array;
  }): Promise<PathKit>;
}

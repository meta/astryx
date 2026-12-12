// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The launch hold's JavaScript side (launchHold.ts): reportFirstContent tells the Android shell once per runtime (the
 * router's first focused layout or markFirstFrame, whichever is first), platformInitialURL reads the launch URL
 * synchronously; both are no-ops without the module (iOS, an older binary) and in a Preview project's runtime.
 */
import {
  claimFirstContentReport,
  platformInitialURL,
  reportFirstContent,
  resetLaunchHoldForTesting,
  setLaunchModuleForTesting,
} from './launchHold';
import {launchModule} from './module';
import {recordFirstFrame} from './launch';

type LaunchMock = {
  firstContent?: jest.Mock;
  initialURL?: jest.Mock;
  holdUntilFirstContent?: jest.Mock;
};
/** The stand-in module each test drives (set through the seam before every call). */
const launch: {module: LaunchMock | null} = {module: null};
const use = (module: LaunchMock | null) => {
  launch.module = module;
  setLaunchModuleForTesting(module);
};

const globals = globalThis as {__astryxPreviewPrelude?: unknown};
beforeEach(() => {
  resetLaunchHoldForTesting();
  use({
    firstContent: jest.fn(),
    initialURL: jest.fn(() => null),
    holdUntilFirstContent: jest.fn(() => true),
  });
});
afterEach(() => {
  delete globals.__astryxPreviewPrelude;
  resetLaunchHoldForTesting();
});

it('has no module handle outside Android (Jest resolves the iOS/default wrapper): both calls are no-ops', () => {
  expect(launchModule).toBeNull();
  setLaunchModuleForTesting(undefined);
  expect(platformInitialURL()).toBeUndefined();
  expect(() => reportFirstContent()).not.toThrow();
});

describe('reportFirstContent', () => {
  it('calls firstContent once per runtime', () => {
    reportFirstContent();
    reportFirstContent();
    expect(launch.module!.firstContent).toHaveBeenCalledTimes(1);
  });

  it('is reached by the first-frame measure (markFirstFrame) too, still once', () => {
    recordFirstFrame({route: 'Home'});
    reportFirstContent();
    expect(launch.module!.firstContent).toHaveBeenCalledTimes(1);
  });

  it('is a no-op without the module (iOS) or its method, and swallows a throwing module', () => {
    use(null);
    expect(() => reportFirstContent()).not.toThrow();
    resetLaunchHoldForTesting();
    use({});
    expect(() => reportFirstContent()).not.toThrow();
    resetLaunchHoldForTesting();
    use({
      firstContent: jest.fn(() => {
        throw new Error('gone');
      }),
    });
    expect(() => reportFirstContent()).not.toThrow();
  });

  it("does nothing in a Preview project's runtime (the launch window is the app's)", () => {
    globals.__astryxPreviewPrelude = {version: 1};
    reportFirstContent();
    expect(launch.module!.firstContent).not.toHaveBeenCalled();
  });
});

describe('platformInitialURL', () => {
  it('answers the module: a URL, or null for none', () => {
    launch.module!.initialURL!.mockReturnValueOnce('astryx://detail/1');
    expect(platformInitialURL()).toBe('astryx://detail/1');
    expect(platformInitialURL()).toBeNull();
    launch.module!.initialURL!.mockReturnValueOnce('');
    expect(platformInitialURL()).toBeNull();
  });

  it('is undefined (read it asynchronously) without the module or its method, when it throws, or in a project', () => {
    use(null);
    expect(platformInitialURL()).toBeUndefined();
    use({firstContent: jest.fn()});
    expect(platformInitialURL()).toBeUndefined();
    use({
      initialURL: jest.fn(() => {
        throw new Error('gone');
      }),
    });
    expect(platformInitialURL()).toBeUndefined();
    use({initialURL: jest.fn(() => 'astryx://x')});
    globals.__astryxPreviewPrelude = {version: 1};
    expect(platformInitialURL()).toBeUndefined();
    expect(launch.module!.initialURL).not.toHaveBeenCalled();
  });
});

describe('claimFirstContentReport', () => {
  it('says it once per runtime', () => {
    claimFirstContentReport();
    claimFirstContentReport();
    expect(launch.module!.holdUntilFirstContent).toHaveBeenCalledTimes(1);
  });

  it('is a no-op without the module or its method (an older binary), and swallows a throwing module', () => {
    use(null);
    expect(() => claimFirstContentReport()).not.toThrow();
    resetLaunchHoldForTesting();
    use({firstContent: jest.fn()});
    expect(() => claimFirstContentReport()).not.toThrow();
    resetLaunchHoldForTesting();
    use({
      holdUntilFirstContent: jest.fn(() => {
        throw new Error('gone');
      }),
    });
    expect(() => claimFirstContentReport()).not.toThrow();
  });

  it("does nothing in a Preview project's runtime", () => {
    globals.__astryxPreviewPrelude = {version: 1};
    claimFirstContentReport();
    expect(launch.module!.holdUntilFirstContent).not.toHaveBeenCalled();
  });
});

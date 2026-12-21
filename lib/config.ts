/** The server this build talks to, baked in by wxt.config.ts. */
export const BASE_URL: string = __TOKITOKI_BASE_URL__;

/**
 * A local build with TOKITOKI_FAKE_SIGN_IN=1 counts as signed in without a
 * key, so its pages can be seen before the server's sign-in exists. Never set
 * for a release; nothing is uploaded yet, so the fake key goes nowhere.
 */
export const FAKE_SIGN_IN: boolean = __TOKITOKI_FAKE_SIGN_IN__;

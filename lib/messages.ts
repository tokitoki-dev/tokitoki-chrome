/** Messages from extension pages to the service worker. */
export type Message = { type: 'signIn' };

export type SignInReply = { ok: true } | { ok: false; error: string };

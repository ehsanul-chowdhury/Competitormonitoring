/** The session cookie's name, kept apart from the session module itself so
 * the edge middleware can read it without pulling in the Admin SDK. */
export const SESSION_COOKIE = "session"

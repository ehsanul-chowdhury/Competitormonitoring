/** The shape of Firebase's browser configuration and the global the server
 * writes it to. Kept free of server-only imports so client code can read both
 * without pulling the environment in. */
export type FirebaseWebConfig = {
  apiKey: string
  authDomain: string
  projectId: string
  appId: string
}

export const FIREBASE_CONFIG_GLOBAL = "__INTELFLOCK_FIREBASE__"

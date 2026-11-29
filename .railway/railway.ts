import { defineRailway, github, postgres, preserve, project, redis, service, volume } from "railway/iac";

export default defineRailway(() => {
  const Competitormonitoring = github("ehsanul-chowdhury/Competitormonitoring", { branch: "main" });

  const redisDatabase = redis("redis", { region: "iad" });
  redisDatabase.deploy = { multiRegionConfig: { iad: { numReplicas: 1 } }, startCommand: "/bin/sh -c \"rm -rf $RAILWAY_VOLUME_MOUNT_PATH/lost+found/ && exec docker-entrypoint.sh redis-server --requirepass $REDIS_PASSWORD --save 60 1 --dir $RAILWAY_VOLUME_MOUNT_PATH\"" };
  const postgresDatabase = postgres("postgres", { region: "iad" });
  postgresDatabase.deploy = { multiRegionConfig: { iad: { numReplicas: 1 } } };
  // A volume attaches to exactly one service, and avatars are not
  // regenerable, so the web service gets its own rather than sharing.
  const uploads = volume("uploads", { alerts: { usage: { "100": {}, "80": {}, "95": {} } }, allowOnlineResize: true, region: "iad", sizeMB: 500 });
  const redisVolume = volume("redis-volume", { alerts: { usage: { "100": {}, "80": {}, "95": {} } }, allowOnlineResize: true, region: "iad", sizeMB: 500 });
  const postgresVolume = volume("postgres-volume", { alerts: { usage: { "100": {}, "80": {}, "95": {} } }, allowOnlineResize: true, region: "iad", sizeMB: 500 });
  // Orphaned by an earlier attempt and attached to nothing. Empty, but it
  // still counts against the plan; safe to delete once nobody wants it.
  const storage = volume("storage", { alerts: { usage: { "100": {}, "80": {}, "95": {} } }, allowOnlineResize: true, region: "iad", sizeMB: 500 });
  // Page snapshots are the one thing a container cannot afford to lose: a
  // scan diffs the new page against the last snapshot, so an empty store
  // makes every page look unchanged and the feed goes quiet after a release.
  const snapshots = volume("snapshots", { alerts: { usage: { "100": {}, "80": {}, "95": {} } }, allowOnlineResize: true, region: "iad", sizeMB: 500 });
  // NEST_API_URL is set on the service rather than built here. A service's
  // env entry is a reference object, not a string, so interpolating one into
  // a template literal yields "http://[object Object]:4100" and every call
  // to the API fails at URL parsing.
  const web = service("web", {
    source: Competitormonitoring,
    build: { buildEnvironment: "V3", builder: "DOCKERFILE", dockerfilePath: "Dockerfile" },
    healthcheck: "/login",
    healthcheckTimeout: 120,
    replicas: { "iad": 1 },
    // The key is the mount path and the value is the volume. Declaring it
    // the other way round silently attaches nothing.
    volumeMounts: { "/app/storage": uploads },
    env: { AVATAR_DIR: preserve(), COMPETITOR_SHOT_DIR: preserve(), DATABASE_URL: preserve(), FIREBASE_SERVICE_ACCOUNT_B64: preserve(), INTERNAL_API_SECRET: preserve(), NEST_API_URL: preserve(), NEXT_PUBLIC_APP_URL: preserve(), NEXT_PUBLIC_FIREBASE_API_KEY: preserve(), NEXT_PUBLIC_FIREBASE_APP_ID: preserve(), NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: preserve(), NEXT_PUBLIC_FIREBASE_PROJECT_ID: preserve(), PORT: preserve() },
  });
  const api = service("api", {
    source: Competitormonitoring,
    build: { buildEnvironment: "V3", builder: "DOCKERFILE", dockerfilePath: "apps/api/Dockerfile" },
    healthcheck: "/health",
    healthcheckTimeout: 120,
    replicas: { "iad": 1 },
    volumeMounts: { "/app/storage": snapshots },
    env: { DATABASE_URL: preserve(), INTERNAL_API_SECRET: preserve(), PORT: preserve(), REDIS_URL: preserve(), STORAGE_DIR: preserve() },
  });

  return project("intelflock", {
    variables: { managed: true },
    resources: [redisDatabase, web, postgresDatabase, api, uploads, redisVolume, postgresVolume, storage, snapshots],
  });
});

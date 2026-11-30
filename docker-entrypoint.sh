#!/bin/sh
set -e

# The "uploads" volume is mounted here at container start, which replaces
# whatever ownership the image had baked in -- so this has to run as root on
# every boot, not just once. Without it, the nextjs user can write inside a
# subdirectory that already exists (e.g. avatars/, created back when this
# ran entirely as root) but can't create a new sibling directory under a
# volume root it doesn't own, which is exactly what broke competitor
# screenshot caching.
mkdir -p /app/storage/avatars /app/storage/competitor-shots
chown -R nextjs:nodejs /app/storage

exec gosu nextjs "$@"

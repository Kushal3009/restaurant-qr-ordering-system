#!/usr/bin/env bash
# Project-only native PostgreSQL cluster. Never reconfigure the system service.
set -euo pipefail
umask 077
cd "$(dirname "$0")/.."
pgbin="${PG_BIN:-$(pg_config --bindir)}"
base="$HOME/.local/share/restaurant-qr"
data="$base/data"
port=56405
mkdir -p "$base"
if [[ "${1:-start}" == stop ]]; then
  "$pgbin/pg_ctl" -D "$data" stop -m fast
  exit
fi
if [[ ! -f "$data/PG_VERSION" ]]; then
  [[ ! -e "$base/owner" ]] || { echo "Check incomplete setup in $base"; exit 1; }
  openssl rand -hex 32 >"$base/owner"
  "$pgbin/initdb" -D "$data" --encoding=UTF8 --no-locale --username=postgres --auth=scram-sha-256 --pwfile="$base/owner"
fi
if ! "$pgbin/pg_ctl" -D "$data" status >/dev/null; then
  "$pgbin/pg_ctl" -D "$data" -l "$base/server.log" -o "-p $port -h 127.0.0.1 -k '$base'" start
fi
export PGHOST=127.0.0.1 PGPORT="$port" PGUSER=postgres PGDATABASE=postgres
export PGPASSWORD="$(cat "$base/owner")"
psql_local(){ "$pgbin/psql" -X -w -q -v ON_ERROR_STOP=1 "$@"; }
[[ "$(psql_local -Atc 'SHOW data_directory')" == "$data" ]] || { echo 'Wrong database cluster'; exit 1; }
for suffix in '' _test; do
  role="restaurant_app$suffix"
  db="restaurant_ordering$suffix"
  if [[ ! -f "$base/$role" ]]; then openssl rand -hex 32 >"$base/$role"; fi
  secret=$(cat "$base/$role")
  if [[ "$(psql_local -Atc "SELECT count(*) FROM pg_roles WHERE rolname='$role'")" == 0 ]]; then
    printf "CREATE ROLE %s LOGIN PASSWORD '%s'\n" "$role" "$secret" | psql_local
  fi
  if [[ "$(psql_local -Atc "SELECT count(*) FROM pg_database WHERE datname='$db'")" == 0 ]]; then
    psql_local -c "CREATE DATABASE $db OWNER $role"
    psql_local -c "REVOKE CONNECT ON DATABASE $db FROM PUBLIC"
    psql_local -c "GRANT CONNECT ON DATABASE $db TO $role"
  fi
  key=DATABASE_URL
  if [[ -n "$suffix" ]]; then key=TEST_DATABASE_URL; fi
  config=apps/api/.env
  touch "$config"
  chmod 600 "$config"
  if ! grep -qE "^[[:space:]]*(export +)?$key=" "$config"; then
    printf '\n%s=postgresql://%s:%s@127.0.0.1:%s/%s\n' "$key" "$role" "$secret" "$port" "$db" >> "$config"
  else
    echo "Keeping existing $key in $config"
  fi
done
echo "Restaurant PostgreSQL is running on 127.0.0.1:$port"

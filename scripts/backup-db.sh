#!/bin/sh
set -eu
umask 077

if [ "$#" -ne 1 ]; then
    printf 'Usage: %s NEW_BACKUP_FILE\n' "$0" >&2
    exit 2
fi

test -n "${PGDATABASE:-}" || { printf 'Set PGDATABASE and PostgreSQL connection variables.\n' >&2; exit 2; }
test ! -e "$1" || { printf 'Choose a new backup filename.\n' >&2; exit 2; }
folder=$(dirname "$1")
temporary=$(mktemp "$folder/.re-db.XXXXXX")
trap 'rm -f "$temporary"' EXIT HUP INT TERM
pg_dump --format=custom --no-owner --no-acl --file="$temporary"
ln "$temporary" "$1"
printf 'Database backup written to %s\n' "$1"

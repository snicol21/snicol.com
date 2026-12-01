# snicol

snicol creates, updates, lists, and gets blog posts, notes, and journal entries on snicol.com.

## Install

From this repo:

```sh
pnpm install
node packages/content/src/bin.ts --help
```

The bin name is `snicol`. Node 22.18 or later runs the TypeScript file directly. The examples write snicol for node packages/content/src/bin.ts.

## Set the environment

`SNICOL_CONTENT_URL` is the site origin, such as `https://snicol.com`. For a local content server, use `http://127.0.0.1:3004`.

`SNICOL_CONTENT_TOKEN` is an API key. The CMS shows it once, when an admin creates it. This is a placeholder, not a working key:

```sh
export SNICOL_CONTENT_URL=https://snicol.com
export SNICOL_CONTENT_TOKEN=sk_live_xxx
```

If either variable is missing, `snicol` names the missing variable and exits. It does not print the key.

## Collections and commands

`blog` is a post. `note` is a note. `journal` is a journal entry.

An API key needs the matching scope. Blog and note scopes can create, update, list, and get. The journal scope can create. An API key cannot list, get, or update journal entries. The server returns 403.

`--slug` uses lowercase letters, numbers, and hyphens. `list` prints at most 100 results.

```sh
snicol blog create --title "Queueing theory" --slug queueing-theory --excerpt "Why queues grow." --body "The first paragraph."
snicol blog update --slug queueing-theory --title "Queueing"
snicol blog list
snicol blog get --slug queueing-theory

snicol note create --title "Pins" --slug pins --body "A private note."
snicol note update --slug pins --excerpt "Pins and tags."
snicol note list
snicol note get --slug pins

snicol journal create --title "Tuesday" --slug tuesday --body "A private entry."
```

`--excerpt` is required for `blog create`. It is optional for a note or a journal entry. `--body` is the text of the post, note, or entry.

`snicol --help` prints the overview. `snicol blog create --help` prints one command. The same `--help` form works for `blog`, `note`, and `journal`, and for `create`, `update`, `list`, and `get`.

## Create and revoke a key

Create a key at `/cms/collections/api-keys`. Copy the key before you leave the page. The server stores a hash and a short prefix, not the key.

Sign in as an admin and open the key. Choose Revoke, then save. You cannot undo a revoke. The next call with that key receives 401.

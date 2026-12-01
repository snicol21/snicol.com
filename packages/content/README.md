# snicol

`snicol` creates, updates, lists, and gets content on snicol.com. It reads two environment variables and does not read a config file.

## Install

From this repo:

```sh
pnpm install
node packages/content/src/bin.ts --help
```

The bin name is `snicol`. Node 22 runs the TypeScript file directly.

## Set the environment

`SNICOL_CONTENT_URL` is the site origin, such as `https://snicol.com`. For a local content server, use `http://127.0.0.1:3004`.

`SNICOL_CONTENT_TOKEN` is an agent key. The CMS shows the key once, when an admin creates it. This is a placeholder, not a working key:

```sh
export SNICOL_CONTENT_URL=https://snicol.com
export SNICOL_CONTENT_TOKEN=sk_live_xxx
```

If either variable is missing, `snicol` names the missing variable and exits. It does not print the key.

## Commands

`blog` is a post. `note` is a note. `journal` is a journal entry.

A key needs the matching scope. Blog and note scopes can create, update, list, and get. The journal scope can create. A key cannot list, get, or update journal entries. The server refuses those calls.

`--slug` uses lowercase letters, numbers, and hyphens. `list` prints at most 100 documents.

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
snicol journal update --slug tuesday --title "Nope"
snicol journal list
snicol journal get --slug tuesday
```

`--excerpt` is required for `blog create`. It is optional for a note or a journal entry. `--body` is the document text.

`snicol --help` prints the overview. `snicol blog create --help` prints one command. The same `--help` form works for `blog`, `note`, and `journal`, and for `create`, `update`, `list`, and `get`.

## Revoke a key

Sign in as an admin and open `/cms/collections/api-keys`. Open the key, check **Revoked**, and save. Revocation stays on. The next call with that key receives 401.

Create a key on that same screen. Copy the secret before you leave the page. The server stores a hash and a short prefix, not the secret.

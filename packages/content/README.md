# snicol

snicol creates, updates, lists, and gets blog posts, notes, journal entries, the Now page, and Today I Learned notes on snicol.com. It reads two environment variables and does not read a config file.

## Install

From this repo:

```sh
pnpm install
node packages/content/src/bin.ts --help
```

The bin name is `snicol`. Node 22.23.5 or later runs the TypeScript file directly. The examples write snicol for node packages/content/src/bin.ts.

## Set the environment

`SNICOL_CONTENT_URL` is the site origin, such as `https://snicol.com`. For a local content server, use `http://127.0.0.1:3004`.

`SNICOL_CONTENT_TOKEN` is an API key. The CMS shows it once, when an admin creates it. This is a placeholder, not a working key:

```sh
export SNICOL_CONTENT_URL=https://snicol.com
export SNICOL_CONTENT_TOKEN=sk_live_xxx
```

If either variable is missing, `snicol` names the missing variable and exits. It does not print the key. A missing URL is exit 2. A missing token is exit 3.

## Collections and commands

`blog` is a post. `note` is a note. `journal` is a journal entry. `now` is the Now page. `til` is a public Today I Learned note.

Now and Today I Learned use the blog scope. `snicol now get` reads the page. `snicol now update` needs blog update. `snicol til create` needs the blog scope. Today I Learned list and get need blog read. Today I Learned update needs blog update.

An API key needs the matching scope to create. List and get need that scope and read. Update needs that scope and update. Without the scope and the toggle, the server returns 403. A new key can read and update blog posts and notes when it has those scopes. Journal read and journal update start off.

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

snicol now get
snicol now update --lede "What I am building." --file now-items.json

snicol til create --title "Cache tags" --slug cache-tags --body "Tag the fetch, then expire the tag."
snicol til list
snicol til get --slug cache-tags
```

`--id <id>` is the numeric id from list or get. `update` and `get` take `--id` or `--slug`. `create` and `list` do not take `--id`.

`--excerpt` is required for `blog create`. It is optional for a note or a journal entry. `--body` is the text of the post, note, or entry.

`--date` is optional on create. Use YYYY-MM-DD. 2026-02-31 is a usage error, exit 2. Update, list, and get do not take `--date`. A blog post stores it as publishedAt at noon UTC. A note or a journal entry stores it as date at noon UTC.

`snicol --help` prints the overview. `snicol blog create --help` prints one command. The same `--help` form works for `blog`, `note`, and `journal`, and for `create`, `update`, `list`, and `get`.

## Pass a body

`--body <text>` sets the body to that text. Piped stdin is ignored.

`--body -` reads the body from stdin. A terminal stdin is a usage error.

`--file <path>` reads the body from that file. Piped stdin is ignored.

Passing `--body` and `--file` together is a usage error. snicol reads neither source.

On create, stdin is the body when `--body` and `--file` are omitted and stdin is not a terminal.

On update, pass `--body -` to read stdin.

```sh
printf '%s\n' "The first paragraph." | snicol blog create --title "Queueing theory" --slug queueing-theory --excerpt "Why queues grow." --body -
snicol note create --title "Pins" --slug pins --file pins.txt
```

## Print JSON

Pass `--json` to print one JSON document.

Create, update, and get print the record. List prints an array of at most 100 records. A record has `id`, `title`, `slug`, `excerpt`, and `body`.

Success prints that document with or without `--json`. Stdout has no other text.

With `--json`, an error is one JSON document on stderr and stdout is empty:

```json
{"error":{"code":"usage","message":"blog create needs --title","status":null}}
```

`code` is `usage`, `auth`, `api`, or `internal`. `status` is an HTTP status, or `null`.

Without `--json`, an error is one `snicol:` line on stderr.

## Exit codes

- `0` is success.
- `1` is an unexpected internal error. snicol got a success response it cannot read, or snicol failed.
- `2` is a usage error. The arguments, the URL, or a body file is wrong.
- `3` is an auth error. The token is missing or revoked, or the server returned 401 or 403.
- `4` is an API error. The server returned another non-2xx status, redirected, or could not be reached.

Journal update, list, and get return 403 for API keys unless the key has the journal scope and the matching toggle. List and get need journal read. Update needs journal update. A journal scope can still create an entry. snicol exits 3.

## For agents

snicol never prompts. A missing flag is a usage error, exit 2.

Pass `--json`. Branch on the exit code. Read the record or the error document. Do not scrape the `snicol:` line.

## Create and revoke a key

Create a key at `/cms/collections/api-keys`. Copy the key before you leave the page. The server stores a hash and a short prefix, not the key.

Sign in as an admin and open the key. Choose Revoke, then save. You cannot undo a revoke. The next call with that key receives 401.

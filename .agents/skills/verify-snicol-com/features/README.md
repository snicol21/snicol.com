# snicol.com feature map

The browser surface is the local proxy. It routes the home page at `/` to the home app. It routes `/design` and `/portfolio` with their descendants to the matching apps without stripping either prefix.

| Feature | Route | Proof |
| --- | --- | --- |
| [Home](home.md) | `/` | The shared Home route is active with one primary navigation, Work and Design work, and the shared display preference persists across app routes. |
| [Portfolio](portfolio.md) | `/portfolio` | The Field Notes disclosure, seed mark, metadata, and cross-app navigation work. |
| [Field Notes case study](field-notes.md) | `/portfolio/projects/example` | The selected project opens from the native disclosure and links back to the prefixed portfolio index. |
| [Design catalog](design.md) | `/design` | Tokens, type scale, component states, the typed catalog, and real page previews render; the theme toggle, Tabs, and nested catalog routes work. |
| [Registry proof](design.md) | `/design/registry-proof` | The package Button and shadcn CLI copy match in behavior, style, focus, and disabled state. |

For a release-level routing check, run `pnpm check:routes` against the active proxy:

```sh
ROUTING_ORIGIN="http://127.0.0.1:${SNICOL_PROXY_PORT:-43102}" pnpm check:routes
```

The command uses port `43102` when `SNICOL_PROXY_PORT` is unset.

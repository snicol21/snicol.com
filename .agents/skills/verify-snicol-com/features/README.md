# snicol.com feature map

The browser surface is the local proxy. It routes the home page at `/` to the home app. It routes `/portfolio` and its descendants to the portfolio app without stripping the prefix.

| Feature | Route | Proof |
| --- | --- | --- |
| [Home](home.md) | `/` | The landing content renders and `Explore the work` reaches the portfolio. |
| [Portfolio](portfolio.md) | `/portfolio` | Selected work, its image, and cross-app navigation render. |
| [Field Notes case study](field-notes.md) | `/portfolio/projects/example` | The selected project opens as a case study and links back to all projects. |
| [Design catalog](design.md) | `/design` (standalone, not proxied) | Tokens, type scale, component states, the typed catalog, and real page previews render; the theme toggle, Tabs, and nested catalog routes work. |
| [Registry proof](design.md) | `/design/registry-proof` (standalone, not proxied) | The package Button and shadcn CLI copy match in behavior, style, focus, and disabled state. |

The design catalog is **not** part of the proxy above. DS-4, not DS-2, owns
its public routing. Verify it at its own standalone base-path URL instead:
`http://127.0.0.1:<design-port>/design` (see [design.md](design.md)).

For a release-level routing check, run `pnpm check:routes` against the active proxy:

```sh
ROUTING_ORIGIN="http://127.0.0.1:${SNICOL_PROXY_PORT:-43102}" pnpm check:routes
```

The command uses port `43102` when `SNICOL_PROXY_PORT` is unset.

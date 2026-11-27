# snicol.com feature map

The browser surface is the Vercel preview. Set `SNICOL_VERIFY_ORIGIN` to that proxy URL, as `SKILL.md` describes. Use local dev only as the fallback.

The proxy routes `/` to the home app. It routes `/design` and `/portfolio`, with their descendants, to the matching apps without stripping either prefix.

| Feature | Route | Proof |
| --- | --- | --- |
| [Home](home.md) | `/` | The shared Home route is active with one primary navigation, Work and Design work, and the shared display preference persists across app routes. |
| [Resume](resume.md) | `/resume` | The resume heading and Download PDF link render. `/resume.pdf` is the one or two page PDF. |
| [Portfolio](portfolio.md) | `/portfolio` | The shared Work route is active, Field Notes disclosure and seed mark work, and display preference persists across app routes. |
| [Field Notes case study](field-notes.md) | `/portfolio/projects/example` | The shared Work route remains active, and the article's contextual link returns to `/portfolio`. |
| [Design catalog](design.md) | `/design` | The shared Design route is active while tokens, type scale, component states, the typed catalog, registry proof link, and real page previews render. |
| [Registry proof](design.md) | `/design/registry-proof` | The shared Design route remains active, and the package Button and shadcn CLI copy match in behavior, style, focus, and disabled state. |

For a routing check, point `pnpm check:routes` at the same preview:

```sh
ROUTING_ORIGIN="$SNICOL_VERIFY_ORIGIN" pnpm check:routes
```

On the local fallback, set `ROUTING_ORIGIN` to that run's proxy origin.

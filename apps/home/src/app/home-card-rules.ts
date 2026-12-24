const privateCardPaths = ["/login", "/cms", "/admin", "/notes", "/journal", "/account"] as const;

type RuleClause =
  | { readonly selector_matches: "a.directory-link" }
  | { readonly href_matches: "/*" }
  | { readonly not: { readonly href_matches: string } };

function excluded(path: (typeof privateCardPaths)[number]): readonly RuleClause[] {
  return [{ not: { href_matches: path } }, { not: { href_matches: `${path}/*` } }];
}

/** Inline JSON for `<script type="speculationrules">` on Home. Not JavaScript. */
export const homeCardSpeculationRule = {
  prerender: [
    {
      where: {
        and: [
          { selector_matches: "a.directory-link" },
          { href_matches: "/*" },
          ...privateCardPaths.flatMap((path) => excluded(path)),
        ] satisfies readonly RuleClause[],
      },
      eagerness: "moderate",
    },
  ],
};

export const homeCardSpeculationRules = JSON.stringify(homeCardSpeculationRule);

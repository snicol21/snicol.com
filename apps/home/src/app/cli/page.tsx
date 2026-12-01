import { SitePageHeader } from "@snicol/ui/components/site-page-header";
import { pageHeaderLabel } from "@snicol/ui/site-routes";
import { siteMetadata } from "@/site-metadata";
import { CliToc } from "./cli-toc";
import {
  cliCommands,
  cliDescription,
  cliEnv,
  cliFamilies,
  cliInstall,
  cliLocalUrl,
  type CliCommandDoc,
} from "./cli-reference";
import { CopyCode } from "./copy-code";
import styles from "./cli.module.css";

export const metadata = siteMetadata.sitePageMetadata("CLI", {
  description: cliDescription,
  path: "/cli",
});

function CodeBlock({ text }: { readonly text: string }) {
  return (
    <div className={styles.code} data-cli-code="">
      <CopyCode className={styles.copy} text={text} />
      <pre>
        <code>{text}</code>
      </pre>
    </div>
  );
}

function CommandBlock({ command }: { readonly command: CliCommandDoc }) {
  const showExample = command.example !== undefined && command.example !== command.usage;
  return (
    <section aria-labelledby={command.id}>
      <h3 id={command.id}>{command.heading}</h3>
      <p>{command.purpose}</p>
      <p className={styles.kicker}>Usage</p>
      <CodeBlock text={command.usage} />
      <p className={styles.kicker}>Flags</p>
      <ul className={styles.flags}>
        {command.flags.map((flag) => (
          <li key={flag.syntax}>
            <code className={styles.inline}>{flag.syntax}</code>
            {flag.detail.length > 0 ? ` ${flag.detail}` : null}
          </li>
        ))}
      </ul>
      {command.note ? <p>{command.note}</p> : null}
      {showExample && command.example ? (
        <>
          <p className={styles.kicker}>Example</p>
          <CodeBlock text={command.example} />
        </>
      ) : null}
    </section>
  );
}

export default function CliPage() {
  return (
    <main className={styles.page} data-cli-page="">
      <SitePageHeader label={pageHeaderLabel("/cli")} title="CLI" />
      <div className={styles.layout}>
        <div className={`${styles.reading} ${styles.intro}`}>
          <p>{cliDescription}</p>
          <p>The commands talk to this site&apos;s content. An API key from the CMS authorizes each call.</p>
        </div>
        <CliToc
          linkClassName={styles.link}
          links={cliCommands.map((command) => ({ id: command.id, label: command.heading }))}
          listClassName={styles.tocList}
          navClassName={styles.toc}
        />
        <div className={`${styles.reading} ${styles.rest}`}>
          <section aria-labelledby="cli-install">
            <h2 id="cli-install">Install</h2>
            <p>From this repo:</p>
            <CodeBlock text={cliInstall} />
            <p>
              The bin name is <code className={styles.inline}>snicol</code>. Node 22.18 or later runs the TypeScript
              file directly. The examples on this page write snicol for{" "}
              <code className={styles.inline}>node packages/content/src/bin.ts</code>.
            </p>
          </section>
          <section aria-labelledby="cli-setup">
            <h2 id="cli-setup">Set the environment</h2>
            <p>
              <code className={styles.inline}>SNICOL_CONTENT_URL</code> is the site origin, such as{" "}
              <code className={styles.inline}>https://snicol.com</code>. For a local content server, use{" "}
              <code className={styles.inline}>{cliLocalUrl}</code>.
            </p>
            <p>
              <code className={styles.inline}>SNICOL_CONTENT_TOKEN</code> is an API key. The CMS shows it once, when an
              admin creates it. This is a placeholder, not a working key:
            </p>
            <CodeBlock text={cliEnv} />
            <p>If either variable is missing, snicol names the missing variable and exits. It does not print the key.</p>
            <p>
              Create and revoke API keys at{" "}
              <a className={styles.link} href="/cms/collections/api-keys">
                /cms/collections/api-keys
              </a>{" "}
              while signed in as an admin. Copy the key before you leave the page. The server stores a hash and a short
              prefix, not the key. The CMS shows a new API key once. A revoked API key receives 401 on every call.
            </p>
            <p>Sign in as an admin and open the key. Choose Revoke, then save. You cannot undo a revoke.</p>
            <p>
              <code className={styles.inline}>--slug</code> uses lowercase letters, numbers, and hyphens.{" "}
              <code className={styles.inline}>list</code> prints at most 100 results.
            </p>
          </section>
          {cliFamilies.map((family) => (
            <section aria-labelledby={`cli-family-${family.id}`} key={family.id}>
              <h2 id={`cli-family-${family.id}`}>{family.title}</h2>
              <p>
                <code className={styles.inline}>{family.id}</code> is {family.kind}. {family.scope.join(" ")}
              </p>
              {cliCommands
                .filter((command) => command.family === family.id)
                .map((command) => (
                  <CommandBlock command={command} key={command.id} />
                ))}
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}

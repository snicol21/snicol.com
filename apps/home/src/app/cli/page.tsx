import type { ReactNode } from "react";
import { PageHeaderMark } from "@snicol/ui/components/page-marks";
import { SitePageHeader } from "@snicol/ui/components/site-page-header";
import { pageIcons } from "@snicol/ui/site-icons";
import { crumbTrail, pageHeaderLabel, routeCrumb } from "@snicol/ui/site-routes";
import { siteMetadata } from "@/site-metadata";
import { CliToc } from "./cli-toc";
import {
  cliAgentGroups,
  cliAgentIntro,
  cliCommands,
  cliDescription,
  cliEnv,
  cliExitCodes,
  cliFamilies,
  cliInstall,
  cliIntroSecond,
  cliQuickstartLead,
  cliReferenceLead,
  cliStepEnv,
  cliStepEnvFollow,
  cliStepFailure,
  cliStepFirst,
  cliStepInstall,
  cliStepInstallFollow,
  cliStepKey,
  cliStepKeySave,
  cliStepSuccess,
  cliTaskGroups,
  cliTasksLead,
  cliToc,
  repeatsHeading,
  type CliCommandDoc,
  type CliNext,
  type CliTask,
} from "./cli-reference";
import { CopyCode } from "./copy-code";
import styles from "./cli.module.css";

export const metadata = {
  ...siteMetadata.sitePageMetadata("CLI", {
    description: cliDescription,
    path: "/cli",
  }),
  icons: pageIcons("cli"),
};

const apiKeyPath = "/cms/collections/api-keys";

function CodeText({ text }: { readonly text: string }) {
  const lines = text.split("\n");
  return lines.map((line, lineIndex) => (
    <span key={`${lineIndex}:${line}`}>
      {lineIndex > 0 ? "\n" : null}
      {line.split(/(\s+)/).map((part, partIndex) =>
        part.trim().length === 0 ? (
          part
        ) : (
          <span className={styles.flagWord} key={`${lineIndex}-${partIndex}`}>
            {part}
          </span>
        ),
      )}
    </span>
  ));
}

function CodeBlock({ text }: { readonly text: string }) {
  return (
    <div className={styles.code} data-cli-code="">
      <CopyCode className={styles.copy} text={text} />
      <pre>
        <code>
          <CodeText text={text} />
        </code>
      </pre>
    </div>
  );
}

function NextLine({ next }: { readonly next: CliNext }) {
  if (next.kind === "single") {
    return (
      <p className={styles.next}>
        Next:{" "}
        <a className={styles.link} href={next.href}>
          {next.label}
        </a>
        .
      </p>
    );
  }
  return (
    <p className={styles.next}>
      Next:{" "}
      <a className={styles.link} href={next.first.href}>
        {next.first.label}
      </a>
      {next.between}
      <a className={styles.link} href={next.second.href}>
        {next.second.label}
      </a>
      .
    </p>
  );
}

function FlagText({ text }: { readonly text: string }) {
  const parts = text.split(/(--[a-z][a-z0-9-]*(?:\s+<[^>\s]+>)?)/);
  return (
    <>
      {parts.map((part, index) =>
        part.startsWith("--") ? (
          <code className={styles.flagWord} key={`${index}-${part}`}>
            {part}
          </code>
        ) : (
          part
        ),
      )}
    </>
  );
}

function withPath(text: string): ReactNode {
  const [before, after] = text.split(apiKeyPath);
  if (after === undefined) return <FlagText text={text} />;
  return (
    <>
      <FlagText text={before} />
      <a className={styles.link} href={apiKeyPath}>
        {apiKeyPath}
      </a>
      <FlagText text={after} />
    </>
  );
}

function withExitCodes(text: string): ReactNode {
  const phrase = "Exit codes";
  const [before, after] = text.split(phrase);
  if (after === undefined) return text;
  return (
    <>
      {before}
      <a className={styles.link} href="#cli-exit-codes">
        {phrase}
      </a>
      {after}
    </>
  );
}

function TaskBlock({ task }: { readonly task: CliTask }) {
  return (
    <section aria-labelledby={task.id}>
      <h4 id={task.id}>{task.heading}</h4>
      {repeatsHeading(task.heading, task.purpose) ? null : <p>{task.purpose}</p>}
      <CodeBlock text={task.example} />
      <p className={styles.meta}>
        Required: <FlagText text={task.required} />
      </p>
      <p className={styles.meta}>
        Optional: <FlagText text={task.optional} />
      </p>
      {task.note ? (
        <p className={styles.meta}>
          <FlagText text={task.note} />
        </p>
      ) : null}
      <NextLine next={task.next} />
    </section>
  );
}

function CommandBlock({ command }: { readonly command: CliCommandDoc }) {
  return (
    <section aria-labelledby={command.id}>
      <h4 id={command.id}>{command.heading}</h4>
      {repeatsHeading(command.heading, command.purpose) ? null : <p>{command.purpose}</p>}
      <p className={styles.kicker}>Usage</p>
      <CodeBlock text={command.usage} />
      <p className={styles.kicker}>Flags</p>
      <ul className={styles.flags}>
        {command.flags.map((flag) => (
          <li key={flag}>
            <code className={styles.inline}>{flag}</code>
          </li>
        ))}
      </ul>
      {command.note ? (
        <p>
          <FlagText text={command.note} />
        </p>
      ) : null}
      {command.body ? (
        <>
          <p className={styles.kicker}>Body</p>
          <ul className={styles.notes}>
            {command.body.map((line) => (
              <li key={line}>
                <FlagText text={line} />
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {command.example ? (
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
      <SitePageHeader
        breadcrumb={crumbTrail(routeCrumb("/cli", "current"))}
        label={pageHeaderLabel("/cli")}
        leading={<PageHeaderMark path="/cli" />}
        title="CLI"
      />
      <div className={styles.layout}>
        <div className={`${styles.reading} ${styles.intro}`}>
          <p>{cliDescription}</p>
          <p>{cliIntroSecond}</p>
        </div>
        <CliToc
          branchClassName={styles.tocBranch}
          fullClassName={styles.tocFull}
          groupClassName={styles.tocGroup}
          labelClassName={styles.tocLabel}
          linkClassName={styles.link}
          navClassName={styles.toc}
          sections={cliToc}
          shortClassName={styles.tocShort}
        />
        <div className={`${styles.reading} ${styles.rest}`}>
          <section aria-labelledby="cli-quickstart">
            <h2 id="cli-quickstart">Quickstart</h2>
            <p>{cliQuickstartLead}</p>
            <section aria-labelledby="cli-install">
              <h3 id="cli-install">1. Install</h3>
              <p>{cliStepInstall}</p>
              <CodeBlock text={cliInstall} />
              <p>{cliStepInstallFollow}</p>
              <NextLine next={{ kind: "single", label: "Get an API key", href: "#cli-api-key" }} />
            </section>
            <section aria-labelledby="cli-api-key">
              <h3 id="cli-api-key">2. Get an API key</h3>
              <p>{withPath(cliStepKey)}</p>
              <p>{cliStepKeySave}</p>
              <NextLine next={{ kind: "single", label: "Set the environment", href: "#cli-setup" }} />
            </section>
            <section aria-labelledby="cli-setup">
              <h3 id="cli-setup">3. Set the environment</h3>
              <p>{cliStepEnv}</p>
              <CodeBlock text={cliEnv} />
              <p>{cliStepEnvFollow}</p>
              <NextLine next={{ kind: "single", label: "Run a first command", href: "#cli-first-command" }} />
            </section>
            <section aria-labelledby="cli-first-command">
              <h3 id="cli-first-command">4. Run a first command</h3>
              <p>{cliStepFirst}</p>
              <CodeBlock text="snicol blog list" />
              <p>{cliStepSuccess}</p>
              <p>{withExitCodes(cliStepFailure)}</p>
              <NextLine next={{ kind: "single", label: "Create a blog post", href: "#task-blog-create" }} />
            </section>
          </section>
          <section aria-labelledby="cli-tasks">
            <h2 id="cli-tasks">Tasks</h2>
            <p>{cliTasksLead}</p>
            {cliTaskGroups.map((group) => (
              <section aria-labelledby={`tasks-${group.id}`} key={group.id}>
                <h3 id={`tasks-${group.id}`}>{group.title}</h3>
                {group.tasks.map((task) => (
                  <TaskBlock key={task.id} task={task} />
                ))}
              </section>
            ))}
          </section>
          <section aria-labelledby="cli-reference">
            <h2 id="cli-reference">Command reference</h2>
            <p>{cliReferenceLead}</p>
            {cliFamilies.map((family) => (
              <section aria-labelledby={`reference-${family.id}`} key={family.id}>
                <h3 id={`reference-${family.id}`}>{family.title}</h3>
                {family.scope.map((sentence) => (
                  <p key={sentence}>
                    <FlagText text={sentence} />
                  </p>
                ))}
                {cliCommands
                  .filter((command) => command.family === family.id)
                  .map((command) => (
                    <CommandBlock command={command} key={command.id} />
                  ))}
              </section>
            ))}
          </section>
          <section aria-labelledby="cli-agents">
            <h2 id="cli-agents">For agents</h2>
            {cliAgentIntro.map((sentence) => (
              <p key={sentence}>{sentence}</p>
            ))}
            {cliAgentGroups.map((group) => (
              <section aria-labelledby={group.id} key={group.id}>
                <h3 id={group.id}>{group.heading}</h3>
                <ul className={styles.notes}>
                  {group.facts.map((fact) => (
                    <li key={fact}>
                      <FlagText text={fact} />
                    </li>
                  ))}
                </ul>
                {group.id === "cli-exit-codes" ? (
                  <table className={styles.codes}>
                    <thead>
                      <tr>
                        <th scope="col">Code</th>
                        <th scope="col">Meaning</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cliExitCodes.map((row) => (
                        <tr key={row.code}>
                          <td>{row.code}</td>
                          <td>{row.text}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : null}
              </section>
            ))}
          </section>
        </div>
      </div>
    </main>
  );
}

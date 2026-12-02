"use client";

import { useState } from "react";
import { PageHeaderMark } from "@snicol/ui/components/page-marks";
import { SitePageHeader } from "@snicol/ui/components/site-page-header";
import { crumbTrail, routeCrumb } from "@snicol/ui/site-routes";
import { Button as PackageButton } from "@snicol/ui/components/ui/button";
import { Button as CopiedButton } from "@/registry-proof/button";

export default function RegistryProofPage() {
  const [packageActivations, setPackageActivations] = useState(0);
  const [copyActivations, setCopyActivations] = useState(0);

  return (
    <main className="frame">
      <div className="frame-inner">
        <SitePageHeader
          breadcrumb={crumbTrail(
            { label: "Package import and local copy" },
            [routeCrumb("/design", "ancestor")],
          )}
          leading={<PageHeaderMark path="/design" />}
          subtitle={
            <p>
              Both columns render the canonical Button source. The right column is copied into this
              fixture by the shadcn CLI.
            </p>
          }
          title="Package import and local copy"
          titleId="proof-title"
        />

        <section className="section" aria-labelledby="comparison-title">
          <div className="section-heading">
            <h2 id="comparison-title">Button comparison</h2>
            <p>Activate each enabled button. Disabled buttons must not change either count.</p>
          </div>

          <div className="preview-pair">
            <section className="preview-frame" aria-labelledby="package-title">
              <p className="preview-eyebrow">Package import</p>
              <h3 id="package-title">Canonical</h3>
              <div className="flex flex-wrap items-center gap-3">
                <PackageButton
                  data-proof="package-default"
                  onClick={() => setPackageActivations((count) => count + 1)}
                >
                  Activate
                </PackageButton>
                <PackageButton data-proof="package-disabled" disabled>
                  Disabled
                </PackageButton>
              </div>
              <p>Activations: {packageActivations}</p>
            </section>

            <section className="preview-frame" aria-labelledby="copy-title">
              <p className="preview-eyebrow">Local copy</p>
              <h3 id="copy-title">Fixture</h3>
              <div className="flex flex-wrap items-center gap-3">
                <CopiedButton
                  data-proof="copy-default"
                  onClick={() => setCopyActivations((count) => count + 1)}
                >
                  Activate
                </CopiedButton>
                <CopiedButton data-proof="copy-disabled" disabled>
                  Disabled
                </CopiedButton>
              </div>
              <p>Activations: {copyActivations}</p>
            </section>
          </div>

          <p className="catalog-row-summary" aria-live="polite">
            Package activations: {packageActivations}. Copy activations: {copyActivations}.
          </p>
        </section>
      </div>
    </main>
  );
}

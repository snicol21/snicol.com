import { accountSecurityState } from "@snicol/auth/account-http";
import { requireSession } from "@snicol/auth/require-session";
import { PageHeaderMark } from "@snicol/ui/components/page-marks";
import { SecurityPanel } from "@snicol/ui/components/security-panel";
import { SitePageHeader } from "@snicol/ui/components/site-page-header";
import { pageIcons } from "@snicol/ui/site-icons";
import { crumbTrail, pageHeaderLabel, routeCrumb } from "@snicol/ui/site-routes";
import { siteMetadata } from "@/site-metadata";

export const dynamic = "force-dynamic";

export const metadata = {
  ...siteMetadata.sitePageMetadata("Security", {
    description: "Passkeys, authenticator backup, and sessions.",
    robots: { index: false, follow: false },
  }),
  icons: pageIcons("admin"),
};

export default async function SecurityPage() {
  const session = await requireSession("/account/security");
  const state = await accountSecurityState(session);
  return (
    <main className="login-panel flex w-full flex-col">
      <div className="grid w-full max-w-xl gap-6">
        <SitePageHeader
          breadcrumb={crumbTrail(routeCrumb("/account/security", "current"))}
          label={pageHeaderLabel("/account/security")}
          leading={<PageHeaderMark path="/account/security" />}
          title="Security"
        />
        <SecurityPanel passkeys={state.passkeys} totp={state.totp} sessions={state.sessions} />
      </div>
    </main>
  );
}

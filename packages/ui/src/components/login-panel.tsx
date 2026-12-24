import type { ReactNode } from "react";
import { PageHeaderMark } from "./page-marks";
import { SitePageHeader } from "./site-page-header";
import { crumbTrail, pageHeaderLabel, routeCrumb } from "../site-routes";
import { LoginPasskey, LoginTotp } from "./login-methods";
import { Button } from "./ui/button";
import { Card, CardContent } from "./ui/card";

export type LoginPanelProps = {
  signIn: (formData: FormData) => void | Promise<void>;
} & (
  | { readonly status: "unconfigured" }
  | { readonly status: "ready"; readonly nextPath: string }
  | { readonly status: "invalid"; readonly nextPath: string }
);

function LoginFrame({ children }: { children: ReactNode }) {
  return (
    <main className="login-panel flex w-full flex-col">
      <div className="grid w-full max-w-xl gap-6">
        <SitePageHeader
          breadcrumb={crumbTrail(routeCrumb("/login", "current"))}
          label={pageHeaderLabel("/login")}
          leading={<PageHeaderMark path="/login" />}
          title="Sign in"
        />
        <Card>
          <CardContent className="grid gap-4">{children}</CardContent>
        </Card>
      </div>
    </main>
  );
}

function LoginForm({
  status,
  nextPath,
  signIn,
}: {
  status: "ready" | "invalid";
  nextPath: string;
  signIn: (formData: FormData) => void | Promise<void>;
}) {
  return (
    <form action={signIn} className="login-form grid gap-4">
      <input type="hidden" name="next" value={nextPath} />
      {status === "invalid" ? (
        <p role="alert" className="text-sm text-destructive">
          That sign-in is not right.
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">Enter your email and your password.</p>
      )}
      <label className="grid gap-2 text-sm font-medium text-foreground" htmlFor="email">
        Email
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          required
          className="h-11 rounded-md border border-input bg-background px-3 text-base text-foreground outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />
      </label>
      <label className="grid gap-2 text-sm font-medium text-foreground" htmlFor="password">
        Password
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          aria-invalid={status === "invalid" ? true : undefined}
          className="h-11 rounded-md border border-input bg-background px-3 text-base text-foreground outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />
      </label>
      <Button type="submit" variant="outline">
        Sign in
      </Button>
    </form>
  );
}

export function LoginPanel(props: LoginPanelProps) {
  if (props.status === "unconfigured") {
    return (
      <LoginFrame>
        <p className="text-base text-foreground">Sign-in is not configured.</p>
      </LoginFrame>
    );
  }

  return (
    <LoginFrame>
      <LoginPasskey nextPath={props.nextPath} />
      <div className="flex items-center gap-3" role="separator" aria-label="or">
        <span className="h-px flex-1 bg-border" />
        <span className="text-sm text-muted-foreground">or</span>
        <span className="h-px flex-1 bg-border" />
      </div>
      <LoginForm status={props.status} nextPath={props.nextPath} signIn={props.signIn} />
      <LoginTotp nextPath={props.nextPath} />
    </LoginFrame>
  );
}

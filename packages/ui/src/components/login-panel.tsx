import type { ReactNode } from "react";
import { Button } from "./ui/button";
import { Card, CardContent, CardFooter } from "./ui/card";

export type LoginPanelProps = {
  signIn: (formData: FormData) => void | Promise<void>;
  signedIn: boolean;
} & (
  | { readonly status: "unconfigured" }
  | { readonly status: "ready"; readonly nextPath: string }
  | { readonly status: "invalid"; readonly nextPath: string }
);

function LoginFrame({ children, signedIn }: { children: ReactNode; signedIn: boolean }) {
  return (
    <main className="mx-auto flex w-full max-w-[1120px] flex-col px-4 py-16 sm:px-8">
      <div className="grid w-full max-w-xl gap-6">
        <div className="grid gap-3">
          <p className="section-label">Account</p>
          <h1 className="text-4xl font-medium tracking-tight text-balance">Sign in</h1>
        </div>
        <Card>
          <CardContent className="grid gap-4">{children}</CardContent>
          {signedIn ? (
            <CardFooter>
              <form action="/logout" method="post">
                <Button type="submit" variant="outline">
                  Sign out
                </Button>
              </form>
            </CardFooter>
          ) : null}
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
    <form action={signIn} className="grid gap-4">
      <input type="hidden" name="next" value={nextPath} />
      {status === "invalid" ? (
        <p role="alert" className="text-sm text-destructive">
          That password is not right.
        </p>
      ) : (
        <p className="text-sm text-muted-foreground">Enter the password for Spencer.</p>
      )}
      <label className="grid gap-2 text-sm font-medium text-foreground" htmlFor="password">
        Password
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          aria-invalid={status === "invalid" ? true : undefined}
          className="h-10 rounded-md border border-input bg-background px-3 text-base text-foreground outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
        />
      </label>
      <Button type="submit">Sign in</Button>
    </form>
  );
}

export function LoginPanel(props: LoginPanelProps) {
  if (props.status === "unconfigured") {
    return (
      <LoginFrame signedIn={props.signedIn}>
        <p className="text-base text-foreground">Sign-in is not configured.</p>
      </LoginFrame>
    );
  }

  return (
    <LoginFrame signedIn={props.signedIn}>
      <LoginForm status={props.status} nextPath={props.nextPath} signIn={props.signIn} />
    </LoginFrame>
  );
}

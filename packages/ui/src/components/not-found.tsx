import { Button } from "./ui/button";

export function NotFound() {
  return (
    <main className="not-found">
      <h1>Page not found</h1>
      <p>That page isn&apos;t here. It may have moved, or the link has a typo.</p>
      <Button asChild>
        <a href="/">Back to home</a>
      </Button>
    </main>
  );
}

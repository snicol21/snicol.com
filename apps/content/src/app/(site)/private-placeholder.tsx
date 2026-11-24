export function PrivatePlaceholder({ title, copy }: { title: string; copy: string }) {
  return (
    <main className="blog">
      <h1>{title}</h1>
      <p className="blog-empty">{copy}</p>
    </main>
  );
}

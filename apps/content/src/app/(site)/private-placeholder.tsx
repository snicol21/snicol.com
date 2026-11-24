export function PrivatePlaceholder({ title, copy }: { title: string; copy: string }) {
  return (
    <main className="blog">
      <h1>{title}</h1>
      <section className="blog-empty">
        <p>{copy}</p>
      </section>
    </main>
  );
}

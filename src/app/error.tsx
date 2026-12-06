"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <section className="section">
      <h1>Something went wrong</h1>
      <p>Please try again. If it keeps happening, use the help box.</p>
      <button type="button" onClick={() => reset()}>Try again</button>
    </section>
  );
}

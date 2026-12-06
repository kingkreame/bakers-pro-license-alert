import { GUIDES } from "@/content/catalog";

export const metadata = { title: "Getting started" };

export default function GettingStartedPage() {
  return (
    <section className="section">
      <h1>Getting started</h1>
      <p>Short guides for the main tasks. The pictures are from the demo dashboards.</p>
      {GUIDES.map((guide) => (
        <article className="card" key={guide.slug} id={guide.slug}>
          <h2>{guide.title}</h2>
          <img src={guide.image} alt={guide.alt} />
          <ol>{guide.steps.map((step) => <li key={step}>{step}</li>)}</ol>
        </article>
      ))}
      <p><a className="btn" href="/apply">Apply free</a></p>
    </section>
  );
}

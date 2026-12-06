import Link from "next/link";

export default function NotFound() {
  return (
    <section className="section">
      <h1>Page not found</h1>
      <p>That page is not here.</p>
      <p><Link className="btn" href="/">Back home</Link></p>
    </section>
  );
}

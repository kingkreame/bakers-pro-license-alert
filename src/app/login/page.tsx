import { Flash, Field } from "@/components/ui";
import { showDemoLogins } from "@/lib/policy";
import { login } from "@/server/actions";

export const metadata = { title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const query = await searchParams;
  return (
    <section className="section">
      <h1>Log in</h1>
      <Flash code={query.error} />
      <form className="panel" action={login}>
        <Field label="Email" name="email" type="email" required autoComplete="email" />
        <Field label="Password" name="password" type="password" required autoComplete="current-password" />
        <button type="submit">Log in</button>
      </form>
      {showDemoLogins() ? (
        <aside className="panel">
          <h2>Demo accounts</h2>
          <p>These exist only after local seed data. They are not on a production server.</p>
          <ul>
            <li>rodric@example.com / Rodric-admin-2026</li>
            <li>employer@example.com / Employer-demo-2026</li>
            <li>worker.a@example.com / Worker-demo-2026</li>
            <li>newbie@example.com / Worker-demo-2026</li>
          </ul>
        </aside>
      ) : null}
    </section>
  );
}

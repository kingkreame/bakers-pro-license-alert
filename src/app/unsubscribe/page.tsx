import { Flash } from "@/components/ui";
import { unsubscribe } from "@/server/actions";

export const metadata = { title: "Unsubscribe" };

export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ token?: string; done?: string; error?: string }> }) {
  const query = await searchParams;
  return (
    <section className="section">
      <h1>Unsubscribe</h1>
      {query.done ? <p className="flash" role="status">You will no longer get license emails.</p> : null}
      <Flash code={query.error} />
      <form className="panel" action={unsubscribe}>
        <input type="hidden" name="token" value={query.token ?? ""} />
        <p>This stops health emails and renewal reminders for this account.</p>
        <button type="submit" data-testid="unsubscribe-confirm">Unsubscribe</button>
      </form>
    </section>
  );
}

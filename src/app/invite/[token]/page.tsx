import { eq } from "drizzle-orm";
import { notFound, redirect } from "next/navigation";
import { getDb } from "@/db";
import { memberships } from "@/db/schema";
import { currentUser } from "@/server/auth";
import { consentInvite } from "@/server/actions";

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const user = await currentUser();
  const db = await getDb();
  const [invite] = await db.select().from(memberships).where(eq(memberships.token, token)).limit(1);
  if (!invite) notFound();
  if (!user) redirect(`/login?next=/invite/${token}`);
  return (
    <section className="section">
      <h1>Share license status?</h1>
      <p>This invite was sent to {invite.invitedEmail}. Agree only if you want that employer to see your license colors.</p>
      <form action={consentInvite}>
        <input type="hidden" name="token" value={token} />
        <button name="choice" value="yes" type="submit">I agree</button>
        <button name="choice" value="no" className="secondary" type="submit">No thanks</button>
      </form>
    </section>
  );
}

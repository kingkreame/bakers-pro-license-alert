import { QUESTION_TOPICS, topicLabel } from "@/content/catalog";
import { Flash, Field, Honeypot } from "@/components/ui";
import { toPublicQuestion } from "@/lib/policy";
import { getDb } from "@/db";
import { listPublicQuestions } from "@/server/store";
import { submitQuestion } from "@/server/actions";

export const metadata = { title: "Questions" };

export default async function QuestionsPage({ searchParams }: { searchParams: Promise<{ q?: string; topic?: string; error?: string; sent?: string }> }) {
  const query = await searchParams;
  const db = await getDb();
  const rows = (await listPublicQuestions(db)).map(toPublicQuestion).filter((row) => row !== null);
  const needle = (query.q ?? "").trim().toLowerCase();
  const filtered = rows.filter((row) => {
    if (query.topic && row.topic !== query.topic) return false;
    if (!needle) return true;
    return `${row.body} ${row.answer} ${row.name}`.toLowerCase().includes(needle);
  });
  const groups = QUESTION_TOPICS.map((topic) => ({
    ...topic,
    items: filtered.filter((row) => row.topic === topic.id),
  })).filter((group) => group.items.length);
  return (
    <section className="section">
      <h1>Questions and answers</h1>
      <p>Published answers only. We never show the email address used to send a question.</p>
      {query.sent ? <p className="flash" role="status">Thanks. We will review it before it appears here.</p> : null}
      <Flash code={query.error} />
      <form className="panel" method="get">
        <Field label="Search" name="q" defaultValue={query.q ?? ""} />
        <label className="field"><span>Topic</span>
          <select name="topic" defaultValue={query.topic ?? ""}>
            <option value="">All topics</option>
            {QUESTION_TOPICS.map((topic) => <option key={topic.id} value={topic.id}>{topic.label}</option>)}
          </select>
        </label>
        <button type="submit">Search</button>
      </form>
      {groups.map((group) => (
        <section key={group.id}>
          <h2>{group.label}</h2>
          {group.items.map((item) => (
            <article className="card" key={item.id}>
              <h3>{item.body}</h3>
              <p>{item.answer}</p>
              <p className="muted">{item.name} · {topicLabel(item.topic)}</p>
            </article>
          ))}
        </section>
      ))}
      <form className="panel" action={submitQuestion} data-testid="question-form">
        <h2>Ask a question</h2>
        <Honeypot />
        <Field label="Name (optional)" name="name" />
        <Field label="Email (optional, only if you want a reply)" name="email" type="email" />
        <label className="field"><span>Topic</span>
          <select name="topic" required>
            {QUESTION_TOPICS.map((topic) => <option key={topic.id} value={topic.id}>{topic.label}</option>)}
          </select>
        </label>
        <label className="field"><span>Question</span><textarea name="body" required minLength={10} /></label>
        <button type="submit">Submit question</button>
      </form>
    </section>
  );
}

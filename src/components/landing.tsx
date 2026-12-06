import { EMPLOYER_PLANS, formatUsd, paymentLinks, showTermPlansOnPricing, TERM_OPTIONS } from "@/config";
import { termQuote } from "@/lib/care";
import { LICENSE_TYPES } from "@/content/catalog";
import type { LandingCopy } from "@/content/copy";
import { ApplyButton, HealthBadge } from "./ui";

export function Landing({ copy }: { copy: LandingCopy }) {
  const apply = copy.locale === "es" ? "/apply" : "/apply";
  return (
    <>
      <section className="hero">
        <p className="tag">{copy.tagline}</p>
        <h1>{copy.hero}</h1>
        <p className="lead">{copy.aboveFold}</p>
        <p>{copy.heroSupport}</p>
        <ApplyButton href={apply} label={copy.apply} />
      </section>
      <section className="section" id="get">
        <h2>{copy.whatTitle}</h2>
        <div className="grid cards">
          {copy.whatCards.map((card) => (
            <article className="card" key={card.title}>
              <div className="icon-tile" aria-hidden="true">{card.title.slice(0, 1)}</div>
              <h3>{card.title}</h3>
              <p>{card.body}</p>
            </article>
          ))}
        </div>
        <ApplyButton href={apply} label={copy.apply} />
      </section>
      <section className="section" id="how">
        <h2>{copy.howTitle}</h2>
        <div className="steps three">
          {copy.howSteps.map((step, index) => (
            <article className="card" key={step.title}>
              <p className="step-no">{index + 1}</p>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </article>
          ))}
        </div>
        <ApplyButton href={apply} label={copy.apply} />
      </section>
      <section className="section" id="boundary">
        <h2>{copy.boundaryTitle}</h2>
        <div className="split">
          <div className="card do">
            <h3>{copy.weDoTitle}</h3>
            <ul>{copy.weDo.map((item) => <li key={item}>{item}</li>)}</ul>
          </div>
          <div className="card dont">
            <h3>{copy.weDontTitle}</h3>
            <ul>{copy.weDont.map((item) => <li key={item}>{item}</li>)}</ul>
          </div>
        </div>
        <ApplyButton href={apply} label={copy.apply} />
      </section>
      <section className="section" id="types">
        <h2>{copy.typesTitle}</h2>
        <div className="types">
          {LICENSE_TYPES.map((type) => (
            <span className="chip" key={type.id}><strong>{type.name}</strong> · {type.plain}</span>
          ))}
          <span className="chip">{copy.typesMore}</span>
        </div>
        <ApplyButton href={apply} label={copy.apply} />
      </section>
      <section className="section" id="health">
        <h2>{copy.healthTitle}</h2>
        <p>{copy.healthIntro}</p>
        <ul className="legend">
          {copy.colors.map((color) => (
            <li key={color.health}><HealthBadge health={color.health} label={color.name} /> <span>{color.body}</span></li>
          ))}
        </ul>
        <ApplyButton href={apply} label={copy.apply} />
      </section>
      <section className="section" id="pricing">
        <h2>{copy.priceTitle}</h2>
        <div className="split">
          <article className="card">
            <h3>{copy.workerPrice}</h3>
            <p>{copy.workerBody}</p>
            {paymentLinks().tip ? (
              <p><a className="btn" href={paymentLinks().tip}>Pay what you can</a></p>
            ) : null}
          </article>
          <article className="card">
            <h3>{copy.employerPrice}</h3>
            <p>{copy.employerBody}</p>
            <p>Teams over 100 workers get a custom quote.</p>
          </article>
        </div>
        {showTermPlansOnPricing() ? (
          <div className="card">
            <h3>Yearly terms</h3>
            <ul>
              {EMPLOYER_PLANS.flatMap((plan) => TERM_OPTIONS.map((term) => {
                const quote = termQuote(plan.id, term.years, 1);
                return <li key={`${plan.id}-${term.years}`}>{plan.name}, {term.years} years: {quote ? formatUsd(quote.yearlyPerSeatCents) : ""} per worker each year. {quote?.summary}</li>;
              }))}
            </ul>
          </div>
        ) : null}
        <ApplyButton href={apply} label={copy.apply} />
      </section>
      <section className="section" id="faq">
        <h2>{copy.faqTitle}</h2>
        {copy.faqs.map((item) => (
          <details className="card" key={item.q}>
            <summary>{item.q}</summary>
            <p>{item.a}</p>
          </details>
        ))}
        <h2>{copy.questionsTitle}</h2>
        <p>{copy.questionsBody}</p>
        <p><a href="/questions">{copy.questionsNav}</a></p>
        <ApplyButton href={apply} label={copy.apply} />
      </section>
      <section className="section">
        <h2>{copy.finalTitle}</h2>
        <ApplyButton href={apply} label={copy.apply} />
      </section>
    </>
  );
}

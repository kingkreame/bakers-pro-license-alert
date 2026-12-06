import Link from "next/link";
import {
  BRAND_NAME,
  BRAND_SHORT,
  CONTACT_EMAIL,
  CONTACT_PHONE_DISPLAY,
  CONTACT_PHONE_TEL,
  DISCLAIMER,
  TAGLINE,
} from "@/config";
import type { LandingCopy } from "@/content/copy";
import { errorText } from "@/content/copy";
import { logout, submitHelp } from "@/server/actions";

export function Mark() {
  return (
    <svg className="mark" viewBox="0 0 64 64" role="img" aria-label={BRAND_SHORT}>
      <rect width="64" height="64" rx="16" fill="#0f4c45" />
      <path d="M32 14c-2 6-8 8-8 16a8 8 0 0 0 16 0c0-8-6-10-8-16z" fill="#f4f0e6" />
      <circle cx="32" cy="30" r="3" fill="#0f4c45" />
      <path d="M24 46h16" stroke="#f4f0e6" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function HealthBadge({ health, label }: { health: string; label?: string }) {
  return <span className={`badge ${health}`}>{label ?? health[0].toUpperCase() + health.slice(1)}</span>;
}

export function Flash({ code, locale = "en" }: { code?: string; locale?: "en" | "es" }) {
  if (!code) return null;
  return <p className="flash" role="alert">{errorText(code, locale)}</p>;
}

export function Honeypot() {
  return (
    <div className="honeypot" aria-hidden="true">
      <label>
        Company website
        <input name="company_website" tabIndex={-1} autoComplete="off" />
      </label>
    </div>
  );
}

export function Field(props: { label: string; name: string; type?: string; required?: boolean; defaultValue?: string; autoComplete?: string }) {
  return (
    <label className="field">
      <span>{props.label}</span>
      <input name={props.name} type={props.type ?? "text"} required={props.required} defaultValue={props.defaultValue} autoComplete={props.autoComplete} />
    </label>
  );
}

export function ApplyButton({ href, label }: { href: string; label: string }) {
  return (
    <p className="row">
      <Link className="btn" href={href}>{label}</Link>
    </p>
  );
}

export function Shell({
  locale,
  copy,
  authed,
  children,
}: {
  locale: "en" | "es";
  copy: LandingCopy;
  authed: boolean;
  children: React.ReactNode;
}) {
  const home = locale === "es" ? "/es" : "/";
  const links = (
    <>
      <a href={`${home}#how`}>{copy.howNav}</a>
      <Link href="/questions">{copy.questionsNav}</Link>
      <Link href="/getting-started">{copy.guidesNav}</Link>
      <a href={`${home}#pricing`}>{copy.pricingNav}</a>
      <a href="#help">{copy.helpNav}</a>
      <Link href={locale === "es" ? "/" : "/es"} className="lang" hrefLang={locale === "es" ? "en" : "es"}>
        {locale === "es" ? "English" : "Español"}
      </Link>
      {authed ? (
        <>
          <Link href="/dashboard">Dashboard</Link>
          <form action={logout}><button className="secondary" type="submit">Log out</button></form>
        </>
      ) : (
        <Link href="/login">{copy.login}</Link>
      )}
      <Link className="btn" href="/apply">{copy.apply}</Link>
    </>
  );
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <div className="disclaimer">{DISCLAIMER}</div>
      <div className="wrap">
        <header className="site">
          <Link href={home} className="brand">
            <Mark />
            <span>
              <strong>{BRAND_NAME}</strong>
              <small>{TAGLINE}</small>
            </span>
          </Link>
          <nav className="desktop" aria-label="Primary">{links}</nav>
          <details className="menu">
            <summary>Menu</summary>
            <nav aria-label="Mobile">{links}</nav>
          </details>
        </header>
        <main id="main">{children}</main>
        <section id="help" className="help">
          <details className="panel">
            <summary>{copy.helpNav}</summary>
            <p>Call or text <a href={`tel:${CONTACT_PHONE_TEL}`}>{CONTACT_PHONE_DISPLAY}</a> or email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>
            <form action={submitHelp} className="panel">
              <Honeypot />
              <input type="hidden" name="back" value={home} />
              <Field label="Name" name="name" autoComplete="name" />
              <Field label="Email" name="email" type="email" autoComplete="email" />
              <Field label="Phone" name="phone" type="tel" autoComplete="tel" />
              <label className="field">
                <span>How can we help?</span>
                <textarea name="message" required minLength={5} />
              </label>
              <label className="check">
                <input type="checkbox" name="setup_help" />
                <span>I want free setup help.</span>
              </label>
              <button type="submit">Send</button>
            </form>
          </details>
        </section>
        <footer className="site">
          <p>{BRAND_NAME}. {DISCLAIMER}</p>
          <p>
            <a href={`tel:${CONTACT_PHONE_TEL}`}>{CONTACT_PHONE_DISPLAY}</a> · <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
          </p>
          <p>
            <Link href="/terms">Terms</Link> · <Link href="/privacy">Privacy</Link> · <Link href="/questions">Questions</Link>
          </p>
        </footer>
      </div>
    </>
  );
}

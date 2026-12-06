export type LicenseType = { id: string; name: string; plain: string; abbr: string };

export const LICENSE_TYPES: LicenseType[] = [
  { id: "cdl", name: "CDL", plain: "Commercial driver's license", abbr: "CDL" },
  { id: "cna", name: "CNA", plain: "Certified nursing assistant", abbr: "CNA" },
  { id: "rn", name: "RN/LPN", plain: "Registered or practical nurse", abbr: "RN" },
  { id: "emt", name: "EMT", plain: "Emergency medical technician", abbr: "EMT" },
  { id: "electrician", name: "Electrician", plain: "Electrical license", abbr: "EL" },
  { id: "contractor", name: "Contractor", plain: "Contractor license", abbr: "CO" },
  { id: "real_estate", name: "Real estate", plain: "Real estate agent", abbr: "RE" },
  { id: "insurance", name: "Insurance", plain: "Insurance agent", abbr: "IN" },
  { id: "security", name: "Security guard", plain: "Security guard registration", abbr: "SG" },
  { id: "barber", name: "Barber/cosmetology", plain: "Barber or cosmetology", abbr: "BR" },
  { id: "other", name: "Other", plain: "Another license or certification", abbr: "+" },
];

export function licenseTypeName(id: string): string {
  return LICENSE_TYPES.find((type) => type.id === id)?.name ?? id;
}

export type LookupLink = {
  id: string;
  type: string;
  state: string;
  name: string;
  url: string;
  notes: string;
  method: "link" | "bulk_download" | "api";
};

export const LOOKUPS: LookupLink[] = [
  {
    id: "rn-nursys",
    type: "rn",
    state: "*",
    name: "Nursys QuickConfirm",
    url: "https://www.nursys.com/LQC/LQCSearch.aspx",
    notes: "Official nurse lookup. Open it yourself. We do not query Nursys.",
    method: "link",
  },
  {
    id: "fl-mqa",
    type: "rn",
    state: "FL",
    name: "Florida DOH MQA license verification",
    url: "https://mqa-internet.doh.state.fl.us/MQASearchServices/HealthCareProviders",
    notes: "Florida health-care license search.",
    method: "link",
  },
  {
    id: "fl-cna",
    type: "cna",
    state: "FL",
    name: "Florida DOH license search",
    url: "https://mqa-internet.doh.state.fl.us/MQASearchServices/HealthCareProviders",
    notes: "Also check your state nurse aide registry. We only link. We do not search it for you.",
    method: "link",
  },
  {
    id: "cna-any",
    type: "cna",
    state: "*",
    name: "State nurse aide registry",
    url: "",
    notes: "Each state runs its own registry. Search the state site and open it yourself.",
    method: "link",
  },
  {
    id: "nremt",
    type: "emt",
    state: "*",
    name: "NREMT verification",
    url: "https://www.nremt.org/verify",
    notes: "Official NREMT lookup. We do not query it.",
    method: "link",
  },
  {
    id: "fl-dbpr-el",
    type: "electrician",
    state: "FL",
    name: "Florida DBPR",
    url: "https://www.myfloridalicense.com/wl11.asp",
    notes: "Florida professional license search.",
    method: "link",
  },
  {
    id: "fl-dbpr-co",
    type: "contractor",
    state: "FL",
    name: "Florida DBPR",
    url: "https://www.myfloridalicense.com/wl11.asp",
    notes: "Florida professional license search.",
    method: "link",
  },
  {
    id: "fl-dbpr-re",
    type: "real_estate",
    state: "FL",
    name: "Florida DBPR",
    url: "https://www.myfloridalicense.com/wl11.asp",
    notes: "Florida professional license search.",
    method: "link",
  },
  {
    id: "fl-dbpr-sg",
    type: "security",
    state: "FL",
    name: "Florida DBPR",
    url: "https://www.myfloridalicense.com/wl11.asp",
    notes: "Florida professional license search.",
    method: "link",
  },
  {
    id: "fl-dbpr-br",
    type: "barber",
    state: "FL",
    name: "Florida DBPR",
    url: "https://www.myfloridalicense.com/wl11.asp",
    notes: "Florida professional license search.",
    method: "link",
  },
  {
    id: "nipr",
    type: "insurance",
    state: "*",
    name: "NIPR",
    url: "https://nipr.com/",
    notes: "National producer registry gateway. Also check your state insurance site.",
    method: "link",
  },
  {
    id: "nmls",
    type: "other",
    state: "*",
    name: "NMLS Consumer Access",
    url: "https://www.nmlsconsumeraccess.org/",
    notes: "Mortgage license lookup. Open it yourself.",
    method: "link",
  },
  {
    id: "faa",
    type: "other",
    state: "*",
    name: "FAA Airmen Inquiry",
    url: "https://amsrvs.registry.faa.gov/airmeninquiry/",
    notes: "Official airmen lookup. We do not query the FAA.",
    method: "link",
  },
  {
    id: "fmcsa",
    type: "cdl",
    state: "*",
    name: "FMCSA National Registry",
    url: "https://nationalregistry.fmcsa.dot.gov/home",
    notes: "Medical examiner registry. We do not query FMCSA and we do not pull driving records. Confirm the CDL with your state DMV.",
    method: "link",
  },
  {
    id: "fl-cdl",
    type: "cdl",
    state: "FL",
    name: "Florida driver license check",
    url: "https://services.flhsmv.gov/DLCheck/",
    notes: "You check your own status on the state site. We never pull a driving record.",
    method: "link",
  },
  {
    id: "oig",
    type: "exclusion",
    state: "*",
    name: "OIG LEIE search",
    url: "https://exclusions.oig.hhs.gov/",
    notes: "Open this yourself. Automatic screening is off unless EXCLUSION_SCREENING is true.",
    method: "link",
  },
  {
    id: "sam",
    type: "exclusion",
    state: "*",
    name: "SAM.gov exclusions search",
    url: "https://sam.gov/search/?index=ex&page=1",
    notes: "Open this yourself. Automatic screening is off unless EXCLUSION_SCREENING is true.",
    method: "link",
  },
];

export function findLookup(type: string, state: string): LookupLink | null {
  const specific = LOOKUPS.find((link) => link.type === type && link.state === state && link.url);
  if (specific) return specific;
  const national = LOOKUPS.find((link) => link.type === type && link.state === "*" && link.url);
  return national ?? null;
}

export const QUESTION_TOPICS = [
  { id: "cdl", label: "CDL" },
  { id: "cna_nursing", label: "CNA/nursing" },
  { id: "trades", label: "Trades" },
  { id: "employers", label: "Employers" },
  { id: "pricing", label: "Pricing/tips" },
  { id: "privacy", label: "Privacy" },
] as const;

export function topicLabel(id: string): string {
  return QUESTION_TOPICS.find((topic) => topic.id === id)?.label ?? id;
}

export const GUIDES = [
  {
    slug: "add-a-license",
    title: "Add a license",
    image: "/guides/add-license.png",
    alt: "Dashboard form for adding a license",
    steps: [
      "Open your dashboard.",
      "Choose the license type and the state.",
      "Add the number if you have it, plus the expiration date.",
      "Save. The color updates from the date and your card file.",
    ],
  },
  {
    slug: "upload-a-card",
    title: "Upload a card",
    image: "/guides/upload-card.png",
    alt: "Upload control for a license card photo or PDF",
    steps: [
      "On the license, choose Upload card.",
      "Pick a JPG, PNG, WEBP, or PDF under 4 MB.",
      "We store the file privately. Our team can review it.",
      "Until it is reviewed, the color stays Yellow.",
    ],
  },
  {
    slug: "check-status",
    title: "Check status",
    image: "/guides/check-status.png",
    alt: "Verify now link to the official agency",
    steps: [
      "Select Verify now. It opens the official agency site.",
      "Look up your own license there.",
      "Come back and choose I checked this today.",
      "We save the date. We do not log into the agency for you.",
    ],
  },
  {
    slug: "change-reminders",
    title: "Change reminders",
    image: "/guides/reminders.png",
    alt: "Reminder day choices and email schedule",
    steps: [
      "On the dashboard, open Reminders.",
      "Check 90, 60, 30, 7, or the expiration day.",
      "Pick a daily health email, a weekly email, alerts only, or off.",
      "Save. Every email has an unsubscribe link.",
    ],
  },
  {
    slug: "invite-workers",
    title: "Invite workers by email",
    image: "/guides/invite-email.png",
    alt: "Employer form to invite a worker by email",
    steps: [
      "Open the employer dashboard.",
      "Enter the worker's name and email.",
      "Send the invite. They must agree before you see licenses.",
      "The roster shows the health color after they agree.",
    ],
  },
  {
    slug: "invite-csv",
    title: "Invite workers by CSV",
    image: "/guides/invite-csv.png",
    alt: "CSV upload for worker invites",
    steps: [
      "Make a CSV with name and email columns.",
      "On the employer dashboard, choose the file.",
      "Upload it. Each new address gets an invite.",
      "Workers still have to agree one by one.",
    ],
  },
] as const;

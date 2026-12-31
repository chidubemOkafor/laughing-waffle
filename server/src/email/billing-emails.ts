import { planLimits } from "../billing/plans.js";
import { renderEmail, siteUrl } from "./template.js";

type Recipient = { name: string };

const billingUrl = () => siteUrl("/dashboard/billing");
const free = planLimits.free;

export function formatEmailDate(date: Date) {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(date);
}

export function formatEmailMoney(amount: number, currency: string) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    currencyDisplay: "narrowSymbol",
    minimumFractionDigits: amount % 100 === 0 ? 0 : 2
  }).format(amount / 100);
}

const freePlanChanges = [
  "One project stays active. Any others are paused, and nothing is deleted.",
  `The API is limited to ${free.apiRequests.toLocaleString("en")} requests a month.`,
  `You can have up to ${free.posts} posts. Posts you already have stay as they are.`
];

/** Sent seven and two days out. Tells renewing customers about the charge, and everyone else what they will lose. */
export function periodEndingEmail(
  to: Recipient,
  input: { endsAt: Date; renews: boolean; isFinal: boolean; amount: string | null; card: string | null }
) {
  const date = formatEmailDate(input.endsAt);
  const prefix = input.isFinal ? "Reminder: your" : "Your";
  if (input.renews) {
    return {
      subject: `${prefix} Pro plan renews on ${date}`,
      ...renderEmail({
        preview: input.amount ? `We will charge ${input.amount} on ${date}.` : `Your next payment is on ${date}.`,
        heading: `Your Pro plan renews on ${date}`,
        name: to.name,
        blocks: [
          { type: "text", text: "This is a reminder that your next payment is coming up. If your card is up to date, there is nothing to do." },
          {
            type: "details",
            rows: [
              ["Plan", "Pro"],
              ["Payment date", date],
              ...(input.amount ? [["Amount", input.amount] as [string, string]] : []),
              ...(input.card ? [["Card", input.card] as [string, string]] : [])
            ]
          }
        ],
        button: { label: "Manage billing", url: billingUrl() },
        note: "You can update your card or cancel on the Billing page before the payment date."
      })
    };
  }
  return {
    subject: `${prefix} Pro plan ends on ${date}`,
    ...renderEmail({
      preview: "Here is what changes, and how to keep everything running.",
      heading: `Your Pro plan ends on ${date}`,
      name: to.name,
      blocks: [
        { type: "text", text: `You have Pro until ${date}. After that your workspace moves to the Free plan.` },
        { type: "list", title: "What changes on Free", items: freePlanChanges }
      ],
      button: { label: "Go to billing", url: billingUrl() },
      note: `You can subscribe again as soon as your current Pro ends on ${date}.`
    })
  };
}

export function paymentDueEmail(to: Recipient, input: { proUntil: Date; amount: string | null }) {
  const date = formatEmailDate(input.proUntil);
  return {
    subject: "Your Pro payment is due",
    ...renderEmail({
      preview: "New posts are on hold until the payment goes through.",
      heading: "Your Pro payment is due",
      name: to.name,
      blocks: [
        { type: "text", text: "Your latest payment did not go through, so you cannot create new posts until it is paid. Your published posts are still live." },
        {
          type: "details",
          rows: [
            ["Plan", "Pro"],
            ...(input.amount ? [["Amount due", input.amount] as [string, string]] : []),
            ["Pay by", date]
          ]
        },
        { type: "list", title: `If it is not paid by ${date}, you move to Free`, items: freePlanChanges }
      ],
      button: { label: "Pay now", url: billingUrl() },
      note: "Already paid? It can take a few minutes to show, and new posts will then work again."
    })
  };
}

export function proEndedEmail(to: Recipient, input: { activeProject: string | null; pausedProjects: string[] }) {
  return {
    subject: "Your Pro plan has ended",
    ...renderEmail({
      preview: "Your workspace is now on the Free plan. Nothing has been deleted.",
      heading: "Your Pro plan has ended",
      name: to.name,
      blocks: [
        { type: "text", text: "Your workspace is now on the Free plan. Nothing has been deleted, and upgrading brings everything back." },
        {
          type: "details",
          rows: [
            ["Plan", "Free"],
            ...(input.activeProject ? [["Active project", input.activeProject] as [string, string]] : []),
            ...(input.pausedProjects.length ? [["Paused", input.pausedProjects.join(", ")] as [string, string]] : []),
            ["API requests", `${free.apiRequests.toLocaleString("en")} a month`]
          ]
        },
        ...(input.pausedProjects.length
          ? [
              {
                type: "text" as const,
                text: "Paused projects cannot be edited and their API returns an error, so any site using them will not load posts. You can choose a different active project in your dashboard."
              }
            ]
          : [])
      ],
      button: { label: "Upgrade to Pro", url: billingUrl() }
    })
  };
}

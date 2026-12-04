export type Plan = {
  name: string;
  audience: string;
  price: string;
  period: string;
  description: string;
  badge?: string;
  cta: string;
  featured?: boolean;
  limits: Array<{ label: string; value: string }>;
  features: string[];
};

export const plans: Plan[] = [
  {
    name: "Pro",
    audience: "For teams and higher traffic",
    price: "$20",
    period: "per month",
    description: "Scale content delivery with higher limits and team-ready workflows later.",
    cta: "Talk to us",
    featured: true,
    limits: [
      { label: "Projects", value: "25" },
      { label: "Posts", value: "10,000" },
      { label: "API requests", value: "500,000/mo" },
      { label: "Image storage", value: "100 GB" }
    ],
    features: ["Multiple projects and API keys", "Higher API limits", "Advanced usage history", "Team controls later"]
  }
];

export const usageMeters = [
  { label: "Projects", used: 1, limit: 1, detail: "Free plan allows one project." },
  { label: "Posts", used: 0, limit: 25, detail: "Drafts and published posts count together." },
  { label: "API requests", used: 0, limit: 1000, detail: "Monthly public API requests." },
  { label: "Image storage", used: 0, limit: 250, detail: "Cloudinary-backed media allowance in MB." }
];

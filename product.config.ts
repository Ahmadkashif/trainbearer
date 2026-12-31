/** Everything a product changes first. Safe to import anywhere: no secrets here. */
export type Limits = { members: number; storageMb: number } & Record<string, number>;
export type Plan = {
  id: string;
  name: string;
  /** Shown to buyers. The amount charged is set in Stripe under the price id. */
  monthly: number;
  currency: string;
  /** Name of the environment variable that holds the Stripe price id. */
  stripePriceEnv?: string;
  limits: Limits;
};

export const product = {
  name: "Trainbearer",
  /** Short, lower case. Used for cookies and file names. */
  slug: "trainbearer",
  port: 5231,
  trialDays: 14,
  /** What a new workspace gets during its trial, and what a sample workspace gets. */
  trial: { id: "trial", name: "Free trial", monthly: 0, currency: "USD", limits: { members: 5, storageMb: 50, weddings: 5 } } as Plan,
  /** "weddings" counts those still to come. Past weddings stay and cost nothing. */
  plans: [
    { id: "solo", name: "Solo", monthly: 29, currency: "USD", stripePriceEnv: "STRIPE_PRICE_SOLO", limits: { members: 2, storageMb: 200, weddings: 40 } },
    { id: "studio", name: "Studio", monthly: 59, currency: "USD", stripePriceEnv: "STRIPE_PRICE_STUDIO", limits: { members: 8, storageMb: 1000, weddings: 200 } },
  ] as Plan[],
  uploads: {
    maxMb: 5,
    /** Checked against the bytes of the file, not its name. */
    types: ["application/pdf", "image/png", "image/jpeg", "text/csv", "text/plain"],
  },
};

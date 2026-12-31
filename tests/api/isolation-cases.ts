import { pdf, type Person, upload } from "./helpers";

const wedding = async (p: Person) => (await p.ok("POST", "/api/weddings", { name: "SECRET-A", date: "2020-06-01" })).id as string;
const supplier = async (p: Person) => (await p.ok("POST", `/api/weddings/${await wedding(p)}/suppliers`, { name: "SECRET-A" })).id as string;

/**
 * One line for each address with an id in it. `make` creates the thing as its owner and returns its address.
 * The isolation test tries every method on it from another workspace. A route that is missing here fails the test.
 */
export const cases: Record<string, { make: (p: Person) => Promise<string>; change?: unknown }> = {
  "/api/files/[id]": { make: async (p) => `/api/files/${(await p.ok("POST", "/api/files", upload("secret.pdf", pdf))).file.id}` },
  "/api/weddings/[id]": { make: async (p) => `/api/weddings/${await wedding(p)}`, change: { name: "stolen", date: "2020-06-01" } },
  "/api/weddings/[id]/save": { make: async (p) => `/api/weddings/${await wedding(p)}/save`, change: { id: "7d6e1d0c-0f0e-4d5e-9a57-0d3c5b7f1a11", base: 1, label: "stolen", items: [] } },
  "/api/weddings/[id]/copy": { make: async (p) => `/api/weddings/${await wedding(p)}/copy`, change: { name: "stolen", date: "2020-06-01" } },
  "/api/weddings/[id]/sheet": { make: async (p) => `/api/weddings/${await wedding(p)}/sheet` },
  "/api/weddings/[id]/revisions": { make: async (p) => `/api/weddings/${await wedding(p)}/revisions` },
  "/api/weddings/[id]/suppliers": { make: async (p) => `/api/weddings/${await wedding(p)}/suppliers`, change: { name: "stolen" } },
  "/api/suppliers/[id]": { make: async (p) => `/api/suppliers/${await supplier(p)}`, change: { name: "stolen" } },
  "/api/suppliers/[id]/link": { make: async (p) => `/api/suppliers/${await supplier(p)}/link` },
};

/** Routes that do not need a workspace. Everything else must answer 401 to a stranger. */
export const open = ["/api/auth/[...all]", "/api/health", "/api/sample", "/api/billing/webhook", "/api/shared/[token]", "/api/contact"];

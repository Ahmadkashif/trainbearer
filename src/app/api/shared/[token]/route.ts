import { z } from "zod";
import { supplierAnswers, supplierView, type SupplierRow } from "@/product/weddings";
import { visitor } from "@/server/api";

const Answer = z.object({ kind: z.enum(["opened", "ok", "cant"]), toldAt: z.string().max(40).nullable(), note: z.string().trim().max(300).default("") });

export const GET = visitor<SupplierRow>("supplier", ({ visit }) => supplierView(visit));
export const POST = visitor<SupplierRow>("supplier", async ({ visit, body }) => supplierAnswers(visit, await body(Answer)));

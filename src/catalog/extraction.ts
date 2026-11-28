import { z } from "zod";

export const categoryPurposes = {
  shampoo: "hair_washing",
  soap: "body_washing",
  toothpaste: "tooth_cleaning",
  face_cream: "face_care",
  deodorant: "underarm_care",
} satisfies Record<string, string>;

export const sizeSchema = z.strictObject({
  value: z.number().positive().max(1e9),
  unit: z.enum(["ml", "g", "piece"]),
});
export const packageSchema = z.strictObject({
  size: sizeSchema,
  pack_quantity: z.number().int().positive().max(1e6),
});
export const packageQuantitySchema = packageSchema.extend({
  total_quantity: z.number().positive().max(1e9),
});
export type PackageQuantity = z.infer<typeof packageQuantitySchema>;

export function packageQuantity(
  input: z.infer<typeof packageSchema>,
): PackageQuantity {
  if (input.size.unit === "piece" && !Number.isSafeInteger(input.size.value))
    throw new Error("Piece counts must be whole numbers");
  return packageQuantitySchema.parse({
    ...input,
    total_quantity: Number((input.size.value * input.pack_quantity).toFixed(6)),
  });
}

const shortText = z.string().trim().min(1).max(2000);
export const candidateSchema = z.strictObject({
  package: packageSchema.nullable(),
  category: z
    .enum(["shampoo", "soap", "toothpaste", "face_cream", "deodorant"])
    .nullable(),
  purpose: z
    .enum([
      "hair_washing",
      "body_washing",
      "tooth_cleaning",
      "face_care",
      "underarm_care",
    ])
    .nullable(),
  ingredients_text: z.string().min(1).max(30000).nullable(),
  variant_attributes: z
    .array(
      z.strictObject({
        name: z.enum(["fragrance", "color", "form"]),
        value: shortText,
      }),
    )
    .max(10),
  claims: z.array(shortText).max(30),
  evidence: z
    .array(
      z.strictObject({
        path: z
          .string()
          .regex(
            /^(package|category|purpose|ingredients_text|variant_attributes\.\d+|claims\.\d+)$/,
          )
          .describe(
            "Use package for the whole package, category, purpose, ingredients_text, variant_attributes.N, or claims.N. N is the zero-based array index.",
          ),
        source_field: shortText,
        quote: z.string().min(1).max(30000),
      }),
    )
    .max(50),
});
export type Candidate = z.infer<typeof candidateSchema>;
export type Validation =
  | { kind: "valid"; candidate: Candidate; quantity: PackageQuantity | null }
  | { kind: "invalid"; errors: { path: string; rule: string }[] };

export function validateCandidate(
  source: Record<string, unknown>,
  input: unknown,
): Validation {
  const parsed = candidateSchema.safeParse(input);
  if (!parsed.success)
    return {
      kind: "invalid",
      errors: parsed.error.issues.map((issue) => ({
        path: issue.path.join("."),
        rule: issue.message,
      })),
    };
  const candidate = parsed.data;
  const errors: { path: string; rule: string }[] = [];
  if (
    new Set(candidate.variant_attributes.map((attribute) => attribute.name))
      .size !== candidate.variant_attributes.length
  )
    errors.push({
      path: "variant_attributes",
      rule: "Provide one value per attribute name",
    });
  const paths = [
    ...(candidate.package ? ["package"] : []),
    ...(candidate.category ? ["category"] : []),
    ...(candidate.purpose ? ["purpose"] : []),
    ...(candidate.ingredients_text ? ["ingredients_text"] : []),
    ...candidate.variant_attributes.map(
      (_, index) => `variant_attributes.${index}`,
    ),
    ...candidate.claims.map((_, index) => `claims.${index}`),
  ];
  for (const path of paths) {
    const evidence = candidate.evidence.filter((entry) => entry.path === path);
    if (!evidence.length)
      errors.push({ path, rule: "Provide source evidence for this field" });
  }
  for (const evidence of candidate.evidence) {
    const original = source[evidence.source_field];
    if (
      !paths.includes(evidence.path) ||
      typeof original !== "string" ||
      !original.includes(evidence.quote)
    )
      errors.push({
        path: `evidence.${evidence.path}`,
        rule: "Quote must occur verbatim in its named source field",
      });
  }
  if (
    candidate.ingredients_text !== null &&
    candidate.ingredients_text !== source.ingredients_text
  )
    errors.push({
      path: "ingredients_text",
      rule: "Copy the complete source ingredient text unchanged, or return null",
    });
  if (
    candidate.category &&
    candidate.purpose &&
    categoryPurposes[candidate.category] !== candidate.purpose
  )
    errors.push({ path: "purpose", rule: "Purpose must match the category" });
  let quantity: PackageQuantity | null = null;
  if (candidate.package) {
    try {
      quantity = packageQuantity(candidate.package);
    } catch {
      errors.push({
        path: "package",
        rule: "Use finite positive quantities, whole piece counts, and a total no greater than 1000000000",
      });
    }
  }
  return errors.length
    ? { kind: "invalid", errors }
    : { kind: "valid", candidate, quantity };
}

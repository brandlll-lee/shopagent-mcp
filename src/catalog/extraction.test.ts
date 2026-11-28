import { expect, it } from "vitest";
import { validateCandidate } from "./extraction";

const source = {
  quantity: "2 x 50 sheets",
  product_name: "Facial wipes",
  categories_tags: "en:soaps",
  ingredients_text: "Aqua, Glycerin",
  labels_en: "Unscented",
};
const candidate = {
  package: { size: { value: 50, unit: "piece" }, pack_quantity: 2 },
  category: "soap",
  purpose: "body_washing",
  ingredients_text: "Aqua, Glycerin",
  variant_attributes: [],
  claims: ["Unscented"],
  evidence: [
    { path: "package", source_field: "quantity", quote: "2 x 50 sheets" },
    { path: "category", source_field: "categories_tags", quote: "en:soaps" },
    { path: "purpose", source_field: "categories_tags", quote: "en:soaps" },
    {
      path: "ingredients_text",
      source_field: "ingredients_text",
      quote: "Aqua, Glycerin",
    },
    { path: "claims.0", source_field: "labels_en", quote: "Unscented" },
  ],
};

it("keeps package hierarchy and computes total content", () => {
  expect(validateCandidate(source, candidate)).toMatchObject({
    kind: "valid",
    quantity: {
      size: { value: 50, unit: "piece" },
      pack_quantity: 2,
      total_quantity: 100,
    },
  });
});

it("rejects fabricated evidence and extra sales fields", () => {
  expect(validateCandidate(source, { ...candidate, price: 100 }).kind).toBe(
    "invalid",
  );
  expect(
    validateCandidate(source, {
      ...candidate,
      evidence: [
        { path: "package", source_field: "quantity", quote: "500 ml" },
      ],
    }).kind,
  ).toBe("invalid");
});

it("requires evidence for each populated field and preserves source ingredients", () => {
  expect(validateCandidate(source, { ...candidate, evidence: [] }).kind).toBe(
    "invalid",
  );
  expect(
    validateCandidate(source, { ...candidate, ingredients_text: "Aqua" }).kind,
  ).toBe("invalid");
});

it("accepts unknown facts without inventing measurements", () => {
  expect(
    validateCandidate(
      {},
      {
        package: null,
        category: null,
        purpose: null,
        ingredients_text: null,
        variant_attributes: [],
        claims: [],
        evidence: [],
      },
    ),
  ).toMatchObject({ kind: "valid", quantity: null });
});

it("rejects fractional pieces and incompatible category-purpose pairs", () => {
  expect(
    validateCandidate(source, {
      ...candidate,
      package: { size: { value: 1.5, unit: "piece" }, pack_quantity: 2 },
    }).kind,
  ).toBe("invalid");
  expect(
    validateCandidate(source, { ...candidate, purpose: "tooth_cleaning" }).kind,
  ).toBe("invalid");
});

it("rejects conflicting values for one variant attribute", () => {
  expect(
    validateCandidate(source, {
      ...candidate,
      variant_attributes: [
        { name: "form", value: "liquid" },
        { name: "form", value: "solid" },
      ],
      evidence: [
        ...candidate.evidence,
        {
          path: "variant_attributes.0",
          source_field: "product_name",
          quote: "Facial wipes",
        },
        {
          path: "variant_attributes.1",
          source_field: "product_name",
          quote: "Facial wipes",
        },
      ],
    }).kind,
  ).toBe("invalid");
});

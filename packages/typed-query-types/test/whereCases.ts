/**
 * Shared where-case table for parseWhere / evaluateFilter / contract suites.
 * Keep in sync with the TypeScript grammar in typed-filters.ts.
 */
import type { TypedWhereInput } from "../src/index";

export type WhereCaseTag = { "@id": string; name: string };
export type WhereCaseCategory = { "@id": string; name: string };
export type WhereCaseItem = {
  "@id": string;
  name: string;
  description?: string;
  price?: number;
  isAvailable?: boolean;
  category?: WhereCaseCategory;
  tags?: WhereCaseTag[];
};

export type ValidWhereCase = {
  label: string;
  where: TypedWhereInput<WhereCaseItem>;
  /** Item names, sorted ascending. */
  expected: string[];
  /** Skip on non-SPARQL backends (e.g. SQLite has no string mode). */
  sparqlOnly?: boolean;
};

export type InvalidWhereCase = {
  label: string;
  where: unknown;
  code:
    | "unknown_property"
    | "unknown_operator"
    | "invalid_operator_for_type"
    | "invalid_value"
    | "invalid_shape";
};

export function buildWhereCases(
  iri: (typeName: string, slug: string) => string,
): {
  docs: WhereCaseItem[];
  valid: ValidWhereCase[];
  invalid: InvalidWhereCase[];
} {
  const electronics: WhereCaseCategory = {
    "@id": iri("Category", "electronics"),
    name: "Electronics",
  };
  const books: WhereCaseCategory = {
    "@id": iri("Category", "books"),
    name: "Books",
  };
  const sports: WhereCaseCategory = {
    "@id": iri("Category", "sports"),
    name: "Sports",
  };
  const tagNew: WhereCaseTag = { "@id": iri("Tag", "new"), name: "New" };
  const tagSale: WhereCaseTag = { "@id": iri("Tag", "sale"), name: "Sale" };
  const tagFeatured: WhereCaseTag = {
    "@id": iri("Tag", "featured"),
    name: "Featured",
  };

  const docs: WhereCaseItem[] = [
    {
      "@id": iri("Item", "laptop"),
      name: "Laptop",
      description: "A powerful laptop",
      price: 999.99,
      isAvailable: true,
      category: electronics,
      tags: [tagNew, tagSale, tagFeatured],
    },
    {
      "@id": iri("Item", "book"),
      name: "TypeScript Handbook",
      description: "Learn TypeScript",
      price: 29.99,
      isAvailable: true,
      category: books,
      tags: [tagNew],
    },
    {
      "@id": iri("Item", "football"),
      name: "Football",
      description: "A football",
      price: 19.99,
      isAvailable: false,
      category: sports,
      tags: [tagSale],
    },
  ];

  const valid: ValidWhereCase[] = [
    {
      label: "tags every name=New",
      where: { tags: { every: { name: { equals: "New" } } } },
      expected: ["TypeScript Handbook"],
    },
    {
      label: "OR[@id laptop, name Football]",
      where: {
        OR: [
          { "@id": iri("Item", "laptop") },
          { name: { equals: "Football" } },
        ],
      },
      expected: ["Football", "Laptop"],
    },
    {
      label: "OR[tags none New, name TS]",
      where: {
        OR: [
          { tags: { none: { name: { equals: "New" } } } },
          { name: { equals: "TypeScript Handbook" } },
        ],
      },
      expected: ["Football", "TypeScript Handbook"],
    },
    {
      label: "OR[NOT name Laptop, price>500]",
      where: {
        OR: [{ NOT: { name: { equals: "Laptop" } } }, { price: { gt: 500 } }],
      },
      expected: ["Football", "Laptop", "TypeScript Handbook"],
    },
    {
      label: "NOT[array of 2]",
      where: {
        NOT: [{ name: { equals: "Laptop" } }, { name: { equals: "Football" } }],
      },
      expected: ["TypeScript Handbook"],
    },
    {
      label: "price lte 25",
      where: { price: { lte: 25 } },
      expected: ["Football"],
    },
    {
      label: "price gt 29.99",
      where: { price: { gt: 29.99 } },
      expected: ["Laptop"],
    },
    {
      label: "price equals 29.99",
      where: { price: { equals: 29.99 } },
      expected: ["TypeScript Handbook"],
    },
    {
      label: "price in [29.99, 19.99]",
      where: { price: { in: [29.99, 19.99] } },
      expected: ["Football", "TypeScript Handbook"],
    },
    {
      label: "category none Electronics",
      where: { category: { none: { name: { equals: "Electronics" } } } },
      expected: ["Football", "TypeScript Handbook"],
    },
    {
      label: "category.name Electronics",
      where: { category: { name: { equals: "Electronics" } } },
      expected: ["Laptop"],
    },
    {
      label: "tags some @id sale",
      where: { tags: { some: { "@id": iri("Tag", "sale") } } },
      expected: ["Football", "Laptop"],
    },
    {
      label: "tags NodeReference sale",
      where: { tags: { "@id": iri("Tag", "sale") } },
      expected: ["Football", "Laptop"],
    },
    {
      label: "category NodeReference books",
      where: { category: { "@id": iri("Category", "books") } },
      expected: ["TypeScript Handbook"],
    },
    {
      label: "name not Laptop",
      where: { name: { not: "Laptop" } },
      expected: ["Football", "TypeScript Handbook"],
    },
    {
      label: "name in",
      where: { name: { in: ["Laptop", "Football"] } },
      expected: ["Football", "Laptop"],
    },
    {
      label: "name notIn",
      where: { name: { notIn: ["Laptop", "Football"] } },
      expected: ["TypeScript Handbook"],
    },
    {
      label: "@id notIn laptop",
      where: { "@id": { notIn: [iri("Item", "laptop")] } },
      expected: ["Football", "TypeScript Handbook"],
    },
    {
      label: "isAvailable false (bare)",
      where: { isAvailable: false },
      expected: ["Football"],
    },
    {
      label: "name contains insensitive",
      where: { name: { contains: "LAP", mode: "insensitive" } },
      expected: ["Laptop"],
    },
    {
      label: "name equals insensitive",
      where: { name: { equals: "laptop", mode: "insensitive" } },
      expected: ["Laptop"],
      sparqlOnly: true,
    },
    {
      label: "description null",
      where: { description: null },
      expected: [],
    },
    {
      label: "description not null",
      where: { description: { not: null } },
      expected: ["Football", "Laptop", "TypeScript Handbook"],
    },
    {
      label: "AND same property at different depths",
      where: {
        AND: [
          { name: { contains: "Lap" } },
          { tags: { some: { name: { contains: "New" } } } },
        ],
      },
      expected: ["Laptop"],
    },
  ];

  const invalid: InvalidWhereCase[] = [
    {
      label: "unknown property",
      where: { notARealField: { equals: "x" } },
      code: "unknown_property",
    },
    {
      label: "dotted key",
      where: { "category.name": { equals: "x" } },
      code: "unknown_property",
    },
    {
      label: "unknown operator like",
      where: { name: { like: "x" } },
      code: "unknown_operator",
    },
    {
      label: "contains on number",
      where: { price: { contains: "9" } },
      code: "invalid_operator_for_type",
    },
    {
      label: "some on scalar",
      where: { name: { some: { name: "x" } } },
      code: "invalid_operator_for_type",
    },
    {
      label: "in with non-array",
      where: { name: { in: "Laptop" } },
      code: "invalid_value",
    },
    {
      label: "empty OR",
      where: { OR: [] },
      code: "invalid_shape",
    },
  ];

  return { docs, valid, invalid };
}

import { describe, expect, test } from "bun:test";
import { JSONSchema7 } from "json-schema";

import { jsonSchema2Select } from "./jsonSchema2Select";

const schema: JSONSchema7 = {
  $schema: "http://json-schema.org/draft-07/schema#",
  $id: "https://example.com/person.schema.json",
  title: "Person",
  description: "A human being",
  type: "object",
  required: ["name", "father"],
  properties: {
    name: {
      type: "string",
    },
    knows: {
      type: "array",
      items: {
        required: ["nick"],
        properties: {
          nick: { type: "string" },
        },
      },
    },
    father: {
      type: "object",
      properties: {
        name: { type: "string" },
        description: { type: "string" },
      },
    },
  },
};

const schema2: JSONSchema7 = {
  $schema: "http://json-schema.org/draft-07/schema#",
  $id: "https://example.com/person.schema.json",
  title: "Person",
  description: "A human being",
  type: "object",
  required: ["name", "father"],
  properties: {
    name: {
      type: "string",
    },
    knows: {
      type: "array",
      items: {
        required: ["nick"],
        properties: {
          nick: { type: "string" },
        },
      },
    },
    father: {
      type: "object",
      properties: {
        "@id": { type: "string" },
        name: { type: "string" },
        description: { type: "string" },
      },
    },
  },
};

describe("make select query", () => {
  test("should make a select query", () => {
    const query = jsonSchema2Select(schema, "http://example.com/person");
    //trim whitespace on each line
    const strippedQuery = query.replace(/^\s+|\s+$/gm, "");
    expect(strippedQuery).toContain("?entity a <http://example.com/person> .");
    expect(strippedQuery).toContain("?entity :name ?name .");
    expect(strippedQuery).toContain("OPTIONAL { ?entity :knows ?knows . }");
  });

  test("empty includedProperties does not exclude all domain properties", () => {
    const query = jsonSchema2Select(
      schema,
      "http://example.com/person",
      [],
      [],
    );
    expect(query).toContain("?name_single");
    expect(query).toContain("?father_name_single");
  });

  test("count query binds only the type pattern", () => {
    const query = jsonSchema2Select(
      schema,
      "http://example.com/person",
      [],
      [],
      undefined,
      true,
    );
    expect(query).toEqual(
      "SELECT (COUNT(DISTINCT ?entity) AS ?entity_count) WHERE {\n    ?entity a <http://example.com/person> .\n    \n}",
    );
    expect(query).not.toContain("OPTIONAL");
  });

  test("paginated list uses a type-first subquery and UNION sibling optionals", () => {
    const query = jsonSchema2Select(
      schema,
      "http://example.com/person",
      [],
      ["name", "knows"],
      {
        orderBy: "name",
        limit: 10,
        offset: 0,
      },
    );
    expect(query).toContain("SELECT ?entity WHERE");
    expect(query).toContain("?entity a <http://example.com/person> .");
    expect(query).toContain("?entity :name ?name .");
    const subqueryBody =
      query.match(
        /SELECT \?entity WHERE \{([\s\S]*?)\}\s*\n\s*ORDER BY/,
      )?.[1] ?? "";
    expect(subqueryBody).not.toContain(":knows");
    expect(query).toContain("OPTIONAL { ?entity :knows ?knows . }");
    expect(query).toContain("LIMIT 10");
    expect(query).toContain("GROUP BY ?entity");
  });

  test("paginated list binds required properties in the outer query too", () => {
    const query = jsonSchema2Select(
      schema,
      "http://example.com/person",
      [],
      ["name", "knows"],
      { limit: 10, offset: 0 },
    );
    // the subquery projects ?entity only; ?name must be bound outside it,
    // or SAMPLE(?name) AS ?name_single is always empty
    expect(query).toContain("(SAMPLE(?name) AS ?name_single)");
    // everything after the closing brace of the paged subquery
    const outerBody = query.slice(
      query.indexOf("}", query.indexOf("LIMIT 10")) + 1,
    );
    expect(outerBody).toContain("?entity :name ?name .");
    expect(outerBody).not.toContain("OPTIONAL { ?entity :name ?name . }");
  });

  test("stub references (<Type>Stub) use the primary fields of <Type>", () => {
    const stubSchema: JSONSchema7 = {
      type: "object",
      properties: {
        name: { type: "string" },
        category: { $ref: "#/definitions/CategoryStub" },
        tags: { type: "array", items: { $ref: "#/definitions/TagStub" } },
      },
      definitions: {
        CategoryStub: {
          type: "object",
          properties: { "@id": { type: "string" }, title: { type: "string" } },
        },
        TagStub: {
          type: "object",
          properties: { "@id": { type: "string" }, label: { type: "string" } },
        },
      },
    };
    const query = jsonSchema2Select(
      stubSchema,
      "http://example.com/item",
      [],
      undefined,
      {
        primaryFields: {
          Category: { label: "title" },
          Tag: { label: "label" },
        },
      } as any,
    );
    // single relation: label of the referenced entity for the table chip
    expect(query).toContain("AS ?category_label_pri");
    expect(query).toContain("?category :title ?category_label_all");
    // array relation: grouped labels
    expect(query).toContain("AS ?tags_label_group");
  });
});

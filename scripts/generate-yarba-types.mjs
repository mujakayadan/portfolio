#!/usr/bin/env node
/**
 * Zero-dependency OpenAPI -> TypeScript schema drift verifier for YARBA public portfolio types.
 *
 * Usage:
 *   node scripts/generate-yarba-types.mjs
 *   node scripts/generate-yarba-types.mjs --spec ./openapi.json
 *   node scripts/generate-yarba-types.mjs --url https://api.yarba.app
 *   node scripts/generate-yarba-types.mjs --spec ./openapi.json --emit
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "..");
const DEFAULT_TYPES_PATH = path.join(REPO_ROOT, "src", "types", "yarba.ts");

const PORTFOLIO_CONTENT_ENDPOINT = "/api/v1/public/portfolio/content";
const POPULAR_ARTICLES_ENDPOINT = "/api/v1/public/portfolio/analytics/popular";

const NESTED_PORTFOLIO_INTERFACES = {
  personal: { interfaceName: "YarbaPersonalInfo", isArray: false },
  career_summary: { interfaceName: "YarbaCareerSummary", isArray: false },
  work_experience: { interfaceName: "YarbaWorkExperience", isArray: true },
  education: { interfaceName: "YarbaEducation", isArray: true },
  skills: { interfaceName: "YarbaSkillCategory", isArray: true },
  projects: { interfaceName: "YarbaProject", isArray: true },
  awards: { interfaceName: "YarbaAward", isArray: true },
  publications: { interfaceName: "YarbaPublication", isArray: true },
};

const SNAKE_CASE_RE = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/;

function printUsage() {
  console.log(`Usage:
  node scripts/generate-yarba-types.mjs [options]

Options:
  --spec <path|url>   Path to a local OpenAPI JSON file or direct OpenAPI URL
  --url <base-url>    YARBA API base URL (fetches <base-url>/openapi.json; defaults to PUBLIC_YARBA_API_URL)
  --types <path>      Path to local TypeScript definitions (default: src/types/yarba.ts)
  --emit              Print generated TypeScript interfaces from the OpenAPI spec
  --help              Show this help message`);
}

function parseArgs(argv) {
  const opts = {
    spec: undefined,
    url: undefined,
    types: DEFAULT_TYPES_PATH,
    emit: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      opts.help = true;
    } else if (arg === "--emit") {
      opts.emit = true;
    } else if (arg === "--spec" && argv[i + 1]) {
      opts.spec = argv[++i];
    } else if (arg === "--url" && argv[i + 1]) {
      opts.url = argv[++i];
    } else if (arg === "--types" && argv[i + 1]) {
      opts.types = path.resolve(process.cwd(), argv[++i]);
    } else {
      throw new Error(`Unknown or incomplete argument: ${arg}`);
    }
  }
  return opts;
}

export function resolveRef(spec, schema, seen = new Set()) {
  if (!schema || typeof schema !== "object") return schema;
  if (typeof schema.$ref === "string") {
    const ref = schema.$ref;
    if (seen.has(ref)) return {};
    seen.add(ref);
    if (!ref.startsWith("#/")) return {};
    const parts = ref.slice(2).split("/");
    let current = spec;
    for (const part of parts) {
      const decoded = part.replace(/~1/g, "/").replace(/~0/g, "~");
      current = current?.[decoded];
    }
    return resolveRef(spec, current, seen);
  }
  return schema;
}

function unwrapNullableSchema(spec, rawSchema) {
  const schema = resolveRef(spec, rawSchema);
  if (!schema || typeof schema !== "object") {
    return { schema: {}, nullable: false };
  }
  if (schema.nullable === true) {
    return { schema, nullable: true };
  }
  const union = schema.anyOf ?? schema.oneOf;
  if (Array.isArray(union)) {
    const hasNull = union.some((entry) => resolveRef(spec, entry)?.type === "null");
    const nonNull = union
      .map((entry) => resolveRef(spec, entry))
      .filter((entry) => entry && entry.type !== "null");
    if (hasNull && nonNull.length === 1) {
      return { schema: nonNull[0], nullable: true };
    }
  }
  if (Array.isArray(schema.type) && schema.type.includes("null")) {
    const nonNullTypes = schema.type.filter((t) => t !== "null");
    return {
      schema: { ...schema, type: nonNullTypes.length === 1 ? nonNullTypes[0] : nonNullTypes },
      nullable: true,
    };
  }
  return { schema, nullable: false };
}

function extractObjectProperties(spec, rawSchema) {
  const { schema } = unwrapNullableSchema(spec, rawSchema);
  const properties = {};
  const required = new Set(Array.isArray(schema.required) ? schema.required : []);

  if (Array.isArray(schema.allOf)) {
    for (const part of schema.allOf) {
      const sub = extractObjectProperties(spec, part);
      Object.assign(properties, sub.properties);
      for (const req of sub.required) required.add(req);
    }
  }

  if (schema.properties && typeof schema.properties === "object") {
    for (const [key, propSchema] of Object.entries(schema.properties)) {
      properties[key] = propSchema;
    }
  }

  return { properties, required };
}

export function parseLocalInterfaces(sourceText) {
  const interfaces = new Map();
  const ifaceRe = /export\s+interface\s+([A-Za-z0-9_]+)\s*\{([\s\S]*?)\}/g;

  for (const match of sourceText.matchAll(ifaceRe)) {
    const name = match[1];
    const body = match[2];
    const fields = new Map();

    for (const rawLine of body.split("\n")) {
      const line = rawLine.replace(/\/\/.*$/, "").trim();
      if (!line) continue;
      const propMatch = line.match(/^([A-Za-z0-9_]+)(\?)?:\s*([^;]+);?$/);
      if (!propMatch) continue;
      const [, fieldName, optToken, typeStr] = propMatch;
      fields.set(fieldName, {
        optional: optToken === "?",
        type: typeStr.trim(),
        nullable: /\bnull\b/.test(typeStr),
      });
    }

    interfaces.set(name, fields);
  }

  return interfaces;
}

function schemaToTsType(spec, rawSchema, overrideName) {
  const { schema, nullable } = unwrapNullableSchema(spec, rawSchema);
  let baseType = "unknown";

  if (overrideName) {
    baseType = overrideName;
  } else if (schema.type === "string") {
    baseType = Array.isArray(schema.enum)
      ? schema.enum.map((v) => JSON.stringify(v)).join(" | ")
      : "string";
  } else if (schema.type === "number" || schema.type === "integer") {
    baseType = "number";
  } else if (schema.type === "boolean") {
    baseType = "boolean";
  } else if (schema.type === "array") {
    const itemType = schemaToTsType(spec, schema.items);
    baseType = itemType.includes(" | ") ? `(${itemType})[]` : `${itemType}[]`;
  } else if (schema.type === "object" || schema.properties) {
    baseType = "Record<string, unknown>";
  }

  return nullable ? `${baseType} | null` : baseType;
}

function findEndpointResponseSchema(spec, endpointPath) {
  const pathItem = spec?.paths?.[endpointPath];
  const getOp = pathItem?.get;
  if (!getOp?.responses) return null;
  const okResp = getOp.responses["200"] ?? getOp.responses["201"] ?? getOp.responses.default;
  const jsonContent = okResp?.content?.["application/json"];
  return jsonContent?.schema ?? null;
}

function findFallbackComponentSchema(spec, candidates) {
  const schemas = spec?.components?.schemas ?? {};
  for (const name of candidates) {
    if (schemas[name]) return schemas[name];
  }
  return null;
}

export function extractExpectedSchemas(spec) {
  const expected = new Map();

  const contentSchema =
    findEndpointResponseSchema(spec, PORTFOLIO_CONTENT_ENDPOINT) ??
    findFallbackComponentSchema(spec, [
      "YarbaPortfolioContent",
      "PublicPortfolioContent",
      "PortfolioContentResponse",
      "PortfolioContent",
    ]);

  if (contentSchema) {
    const contentObj = extractObjectProperties(spec, contentSchema);
    expected.set("YarbaPortfolioContent", {
      enforceSnakeCase: true,
      ...contentObj,
    });

    for (const [propKey, meta] of Object.entries(NESTED_PORTFOLIO_INTERFACES)) {
      const propRaw = contentObj.properties[propKey];
      if (!propRaw) continue;
      const { schema: unwrapped } = unwrapNullableSchema(spec, propRaw);
      const targetSchema = meta.isArray ? unwrapped.items : unwrapped;
      if (!targetSchema) continue;
      expected.set(meta.interfaceName, {
        enforceSnakeCase: true,
        ...extractObjectProperties(spec, targetSchema),
      });
    }
  }

  const popularSchema = findEndpointResponseSchema(spec, POPULAR_ARTICLES_ENDPOINT);
  if (popularSchema) {
    const popularObj = extractObjectProperties(spec, popularSchema);
    const itemsProp = popularObj.properties.items;
    if (itemsProp) {
      const { schema: itemsArr } = unwrapNullableSchema(spec, itemsProp);
      if (itemsArr?.items) {
        expected.set("PopularArticleItem", {
          enforceSnakeCase: false,
          ...extractObjectProperties(spec, itemsArr.items),
        });
      }
    }
  }

  return expected;
}

export function diffSchemaAgainstLocal(spec, localInterfaces) {
  const expectedSchemas = extractExpectedSchemas(spec);
  const issues = [];

  if (expectedSchemas.size === 0) {
    issues.push(
      `Could not locate ${PORTFOLIO_CONTENT_ENDPOINT} response schema or portfolio content schema in OpenAPI spec.`,
    );
    return { issues, checkedInterfaces: 0 };
  }

  for (const [ifaceName, specObj] of expectedSchemas.entries()) {
    const localFields = localInterfaces.get(ifaceName);
    if (!localFields) {
      issues.push(`Missing local interface: ${ifaceName}`);
      continue;
    }

    const specKeys = Object.keys(specObj.properties);
    const localKeys = [...localFields.keys()];

    for (const key of specKeys) {
      if (specObj.enforceSnakeCase && !SNAKE_CASE_RE.test(key)) {
        issues.push(
          `${ifaceName}.${key}: OpenAPI field violates snake_case public schema contract`,
        );
      }
      if (!localFields.has(key)) {
        issues.push(
          `${ifaceName}.${key}: present in OpenAPI spec but missing in src/types/yarba.ts`,
        );
        continue;
      }

      const localField = localFields.get(key);
      const { nullable: specNullable } = unwrapNullableSchema(spec, specObj.properties[key]);
      const specRequired = specObj.required.has(key);

      if (specNullable && !localField.nullable) {
        issues.push(
          `${ifaceName}.${key}: nullable in OpenAPI spec but non-nullable in src/types/yarba.ts (${localField.type})`,
        );
      }
      if (!specRequired && !localField.optional && !localField.nullable) {
        issues.push(
          `${ifaceName}.${key}: optional in OpenAPI spec but required & non-nullable in src/types/yarba.ts`,
        );
      }
    }

    for (const key of localKeys) {
      if (!Object.hasOwn(specObj.properties, key)) {
        issues.push(
          `${ifaceName}.${key}: present in src/types/yarba.ts but absent from OpenAPI spec`,
        );
      }
    }
  }

  return { issues, checkedInterfaces: expectedSchemas.size };
}

function emitTypeScript(spec) {
  const expectedSchemas = extractExpectedSchemas(spec);
  const blocks = [];

  for (const [ifaceName, specObj] of expectedSchemas.entries()) {
    const lines = [`export interface ${ifaceName} {`];
    for (const [key, propSchema] of Object.entries(specObj.properties)) {
      const nested =
        ifaceName === "YarbaPortfolioContent" ? NESTED_PORTFOLIO_INTERFACES[key] : undefined;
      const override = nested
        ? nested.isArray
          ? `${nested.interfaceName}[]`
          : nested.interfaceName
        : undefined;
      const opt = specObj.required.has(key) ? "" : "?";
      const tsType = schemaToTsType(spec, propSchema, override);
      lines.push(`  ${key}${opt}: ${tsType};`);
    }
    lines.push("}");
    blocks.push(lines.join("\n"));
  }

  return `${blocks.join("\n\n")}\n`;
}

async function loadOpenApiSpec(opts) {
  if (opts.spec) {
    if (/^https?:\/\//i.test(opts.spec)) {
      const response = await fetch(opts.spec, { headers: { Accept: "application/json" } });
      if (!response.ok) {
        throw new Error(`Failed to fetch OpenAPI spec from ${opts.spec}: HTTP ${response.status}`);
      }
      return { source: opts.spec, spec: await response.json() };
    }
    const specPath = path.resolve(process.cwd(), opts.spec);
    if (!fs.existsSync(specPath)) {
      throw new Error(`OpenAPI spec file not found: ${specPath}`);
    }
    return { source: specPath, spec: JSON.parse(fs.readFileSync(specPath, "utf8")) };
  }

  const baseUrl = (opts.url ?? process.env.PUBLIC_YARBA_API_URL ?? "").trim().replace(/\/$/, "");
  if (!baseUrl) {
    throw new Error(
      "Missing OpenAPI source. Pass --spec <path|url>, --url <base-url>, or set PUBLIC_YARBA_API_URL.",
    );
  }

  const specUrl = `${baseUrl}/openapi.json`;
  const response = await fetch(specUrl, { headers: { Accept: "application/json" } });
  if (!response.ok) {
    throw new Error(`Failed to fetch OpenAPI spec from ${specUrl}: HTTP ${response.status}`);
  }
  return { source: specUrl, spec: await response.json() };
}

async function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    printUsage();
    process.exit(1);
  }

  if (opts.help) {
    printUsage();
    return;
  }

  let loaded;
  try {
    loaded = await loadOpenApiSpec(opts);
  } catch (err) {
    console.error(`Error: ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  }

  if (opts.emit) {
    process.stdout.write(emitTypeScript(loaded.spec));
    return;
  }

  if (!fs.existsSync(opts.types)) {
    console.error(`Error: Local types file not found: ${opts.types}`);
    process.exit(1);
  }

  const localSource = fs.readFileSync(opts.types, "utf8");
  const localInterfaces = parseLocalInterfaces(localSource);
  const { issues, checkedInterfaces } = diffSchemaAgainstLocal(loaded.spec, localInterfaces);

  if (issues.length > 0) {
    console.error(
      `YARBA OpenAPI schema drift detected (${issues.length} issue${issues.length === 1 ? "" : "s"}) against ${loaded.source}:`,
    );
    for (const issue of issues) {
      console.error(`  - ${issue}`);
    }
    process.exit(1);
  }

  console.log(
    `YARBA schema verified: ${checkedInterfaces} interface${checkedInterfaces === 1 ? "" : "s"} in ${path.relative(REPO_ROOT, opts.types)} match ${loaded.source}.`,
  );
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}

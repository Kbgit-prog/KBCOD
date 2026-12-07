import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { missingScopes, REQUIRED_SCOPES } from "../src/server/services/shops";

describe("scopes", () => {
  it("REQUIRED_SCOPES = shopify.app.toml", () => {
    const m = readFileSync("shopify.app.toml", "utf8").match(/^scopes = "([^"]+)"/m);
    expect([...REQUIRED_SCOPES].sort()).toEqual(m![1]!.split(",").sort());
  });
  it("détecte read_themes manquant, write implique read", () => {
    const old = "read_fulfillments,read_inventory,read_products,write_customers,write_order_edits,write_orders";
    expect(missingScopes(old)).toEqual(["read_themes"]);
    expect(missingScopes(`${old},read_themes`)).toEqual([]);
  });
});

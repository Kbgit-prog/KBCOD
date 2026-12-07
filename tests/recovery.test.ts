import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { markRecovered, newRecoveryToken, recoveryData, recoveryDiscountCode } from "../src/server/services/abandoned";
import type { Sql } from "../src/server/db";
import { createShop, resetDb, setupDb, teardownDb, uuid } from "./helpers";

let db: Sql;
beforeAll(async () => {
  db = await setupDb();
});
afterAll(teardownDb);
beforeEach(resetDb);

async function abandonedRow(shopId: string, status = "abandoned") {
  const token = newRecoveryToken();
  await db`INSERT INTO abandoned (id, shop_id, status, phone_e164, fields, product_id, variant_id, quantity, recovery_token)
    VALUES (${uuid()}, ${shopId}, ${status}, '+2250700000000', ${db.json({ full_name: "Awa", phone: "0700000000" })}, '1', '11', 2, ${token})`;
  return token;
}

describe("Récupération des formulaires abandonnés", () => {
  it("applique la remise uniquement avec un jeton valide de la même boutique", async () => {
    const shop = await createShop("a.myshopify.com", undefined, { abandoned: { discount: { type: "percentage", value: 10 } } });
    const other = await createShop("b.myshopify.com", undefined, { abandoned: { discount: { type: "percentage", value: 10 } } });
    const token = await abandonedRow(shop.id);
    expect(newRecoveryToken()).toMatch(/^KBR-[A-Za-z0-9_-]{16}$/);
    expect(await recoveryDiscountCode(shop, token)).toMatchObject({ code: token, type: "percentage", value: 10 });
    expect(await recoveryDiscountCode(other, token)).toBeNull();
    expect(await recoveryDiscountCode(shop, "KBR-inexistant00000")).toBeNull();
    expect(await recoveryDiscountCode(shop, "PROMO10")).toBeNull();
    const data = await recoveryData(shop, token);
    expect(data).toMatchObject({ variantId: "11", quantity: 2, discountCode: token, fields: { full_name: "Awa" } });
    await markRecovered(shop.id, token.toUpperCase());
    expect(await recoveryDiscountCode(shop, token)).toBeNull();
    const [row] = await db`SELECT status FROM abandoned WHERE recovery_token = ${token}`;
    expect(row!.status).toBe("recovered");
  });

  it("sans remise configurée, le lien préremplit sans code", async () => {
    const shop = await createShop("c.myshopify.com");
    const token = await abandonedRow(shop.id);
    expect(await recoveryDiscountCode(shop, token)).toBeNull();
    expect((await recoveryData(shop, token))?.discountCode).toBeNull();
  });
});

describe("Statistiques détaillées", () => {
  it("compare à la période précédente et regroupe par source UTM et produit", async () => {
    const { statsDetailed } = await import("../src/server/services/stats");
    const shop = await createShop("stats.myshopify.com");
    await db`INSERT INTO stats_daily (shop_id, day, metric, count, amount_minor) VALUES
      (${shop.id}, (now() AT TIME ZONE 'utc')::date, 'orders', 3, 30000),
      (${shop.id}, (now() AT TIME ZONE 'utc')::date - 10, 'orders', 1, 10000)`;
    const quote = { lines: [{ title: "Montre", quantity: 2, unitPrice: 5000 }] };
    await db`INSERT INTO submissions (id, shop_id, status, total_minor, quote, utm) VALUES
      (${uuid()}, ${shop.id}, 'created', 10000, ${db.json(quote)}, ${db.json({ utm_source: "facebook", utm_campaign: "promo" })}),
      (${uuid()}, ${shop.id}, 'created', 10000, ${db.json(quote)}, ${db.json({})})`;
    const s = await statsDetailed(shop.id, 7);
    expect(s.totals.orders?.count).toBe(3);
    expect(s.previous.orders?.count).toBe(1);
    expect(s.utm.map((u) => u.source).sort()).toEqual(["(direct)", "facebook"]);
    expect(s.products[0]).toMatchObject({ title: "Montre", orders: 2, quantity: 4, amount: 20000 });
  });
});

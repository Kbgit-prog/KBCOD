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

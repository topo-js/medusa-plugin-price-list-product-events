import path from "path";
import { Modules } from "@medusajs/framework/utils";
import { medusaIntegrationTestRunner } from "@medusajs/test-utils";
import priceListDatesJob from "@topo-js/medusa-plugin-price-list-product-events/jobs/price-list-dates";
import { createAdminHeaders } from "../helpers/auth";

jest.setTimeout(120 * 1000);

type Headers = { headers: Record<string, string> };

// Product ids announced with product.updated since the last clear.
const updated = new Set<string>();

// Subscribers run after the request returns.
const eventually = async (check: () => void) => {
  for (let i = 0; ; i++) {
    try {
      return check();
    } catch (e) {
      if (i > 40) {
        throw e;
      }

      await new Promise((r) => setTimeout(r, 250));
    }
  }
};

// Lets the subscribers of the last request finish before the next step.
const settle = () => new Promise((r) => setTimeout(r, 1000));

medusaIntegrationTestRunner({
  cwd: path.join(__dirname, "../app"),
  testSuite: ({ api, getContainer }) => {
    describe("Price list product events", () => {
      let admin: Headers;
      let subscribed = false;

      const createProduct = async (title: string) => {
        const {
          data: { product },
        } = await api.post(
          "/admin/products",
          {
            title,
            options: [{ title: "Size", values: ["S"] }],
            variants: [
              {
                title: "S",
                options: { Size: "S" },
                prices: [{ currency_code: "eur", amount: 10 }],
              },
            ],
          },
          admin,
        );

        return product as { id: string; variants: { id: string }[] };
      };

      const createPriceList = async (
        body: Record<string, unknown>,
      ): Promise<{ id: string }> => {
        const {
          data: { price_list },
        } = await api.post(
          "/admin/price-lists",
          { title: "Sale", description: "Sale", type: "sale", ...body },
          admin,
        );

        return price_list;
      };

      const priceOf = (product: { variants: { id: string }[] }) => ({
        variant_id: product.variants[0].id,
        currency_code: "eur",
        amount: 8,
      });

      beforeEach(async () => {
        admin = await createAdminHeaders(getContainer());

        if (!subscribed) {
          getContainer()
            .resolve(Modules.EVENT_BUS)
            .subscribe(
              "product.updated",
              async ({ data }) => {
                updated.add((data as { id: string }).id);
              },
              { subscriberId: "test-product-updated" },
            );

          subscribed = true;
        }

        updated.clear();
      });

      it("announces the products of a new price list, and only those", async () => {
        const onSale = await createProduct("Café");
        const notOnSale = await createProduct("Té");
        await settle();
        updated.clear();

        await createPriceList({ prices: [priceOf(onSale)] });

        await eventually(() => expect([...updated]).toContain(onSale.id));
        await settle();
        expect([...updated]).not.toContain(notOnSale.id);
      });

      it("announces products whose list prices are added, updated or removed", async () => {
        const first = await createProduct("Cacao");
        const second = await createProduct("Mate");
        const priceList = await createPriceList({ prices: [priceOf(first)] });
        await settle();
        updated.clear();

        const {
          data: { created },
        } = await api.post(
          `/admin/price-lists/${priceList.id}/prices/batch`,
          { create: [priceOf(second)] },
          admin,
        );

        await eventually(() => expect([...updated]).toEqual([second.id]));
        updated.clear();

        await api.post(
          `/admin/price-lists/${priceList.id}/prices/batch`,
          { delete: [created[0].id] },
          admin,
        );

        await eventually(() => expect([...updated]).toEqual([second.id]));
      });

      it("announces every product of a list when it is updated or deleted", async () => {
        const first = await createProduct("Rooibos");
        const second = await createProduct("Chai");
        const priceList = await createPriceList({
          prices: [priceOf(first), priceOf(second)],
        });
        await settle();
        updated.clear();

        await api.post(
          `/admin/price-lists/${priceList.id}`,
          { status: "draft" },
          admin,
        );

        await eventually(() =>
          expect([...updated].sort()).toEqual([first.id, second.id].sort()),
        );
        await settle();
        updated.clear();

        await api.delete(`/admin/price-lists/${priceList.id}`, admin);

        await eventually(() =>
          expect([...updated].sort()).toEqual([first.id, second.id].sort()),
        );
      });

      it("announces the products of an active list whose start date just passed", async () => {
        const product = await createProduct("Matcha");
        await createPriceList({
          status: "active",
          starts_at: new Date(Date.now() - 60 * 1000).toISOString(),
          prices: [priceOf(product)],
        });
        const later = await createProduct("Genmaicha");
        await createPriceList({
          status: "active",
          starts_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
          prices: [priceOf(later)],
        });
        await settle();
        updated.clear();

        await priceListDatesJob(getContainer());

        await eventually(() => expect([...updated]).toContain(product.id));
        expect([...updated]).not.toContain(later.id);
      });
    });
  },
});

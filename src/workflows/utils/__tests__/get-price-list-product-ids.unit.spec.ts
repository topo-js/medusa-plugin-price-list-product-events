import {
  getPriceListProductIds,
  type PriceListProductsQuery,
} from "../get-price-list-product-ids";

type Args = Record<string, any>;

// A fake Query over a few prices and price sets.
const fakeQuery = () => {
  const prices = [
    { id: "price_1", price_set_id: "pset_1", price_list_id: "plist_1" },
    { id: "price_2", price_set_id: "pset_2", price_list_id: "plist_1" },
    { id: "price_3", price_set_id: "pset_3", price_list_id: "plist_2" },
    {
      id: "price_4",
      price_set_id: "pset_4",
      price_list_id: "plist_1",
      deleted: true,
    },
  ];

  const priceSets: Record<string, string | null> = {
    pset_1: "prod_b",
    pset_2: "prod_a",
    pset_3: "prod_b",
    pset_4: "prod_c",
    pset_shipping: null,
  };

  const calls: Args[] = [];
  const query: PriceListProductsQuery = {
    graph: async (args: Args) => {
      calls.push(args);

      if (args.entity === "price") {
        const listIds: string[] = args.filters.price_list_id;
        const rows = prices.filter(
          (price) =>
            listIds.includes(price.price_list_id) &&
            (!price.deleted || args.withDeleted),
        );

        const { skip, take } = args.pagination;
        return { data: rows.slice(skip, skip + take) };
      }

      if (args.entity === "price_set") {
        return {
          data: (args.filters.id as string[]).map((id) => ({
            id,
            variant: priceSets[id] ? { product_id: priceSets[id] } : null,
          })),
        };
      }

      throw new Error(`Unexpected entity ${args.entity}`);
    },
  };

  return { query, calls };
};

describe("getPriceListProductIds", () => {
  it("resolves price lists to their products, sorted and unique", async () => {
    const { query } = fakeQuery();

    expect(
      await getPriceListProductIds(query, { price_list_ids: ["plist_1"] }),
    ).toEqual(["prod_a", "prod_b"]);
  });

  it("includes soft-deleted prices with with_deleted", async () => {
    const { query, calls } = fakeQuery();

    expect(
      await getPriceListProductIds(query, {
        price_list_ids: ["plist_1"],
        with_deleted: true,
      }),
    ).toEqual(["prod_a", "prod_b", "prod_c"]);
    expect(calls[0]).toMatchObject({ entity: "price", withDeleted: true });
  });

  it("resolves price sets without reading prices", async () => {
    const { query, calls } = fakeQuery();

    expect(
      await getPriceListProductIds(query, {
        price_set_ids: ["pset_3", "pset_shipping"],
      }),
    ).toEqual(["prod_b"]);
    expect(calls.map((call) => call.entity)).toEqual(["price_set"]);
  });

  it("combines price lists and price sets", async () => {
    const { query } = fakeQuery();

    expect(
      await getPriceListProductIds(query, {
        price_list_ids: ["plist_2"],
        price_set_ids: ["pset_2"],
      }),
    ).toEqual(["prod_a", "prod_b"]);
  });

  it("queries nothing for an empty input", async () => {
    const { query, calls } = fakeQuery();

    expect(await getPriceListProductIds(query, {})).toEqual([]);
    expect(calls).toEqual([]);
  });

  it("pages through prices", async () => {
    const graph = jest.fn(async (args: Args) => {
      if (args.entity === "price") {
        const count = args.pagination.skip === 0 ? 500 : 3;
        return {
          data: Array.from({ length: count }, (_, i) => ({
            id: `price_${args.pagination.skip + i}`,
            price_set_id: "pset_1",
          })),
        };
      }

      return { data: [{ id: "pset_1", variant: { product_id: "prod_1" } }] };
    });

    expect(
      await getPriceListProductIds({ graph }, { price_list_ids: ["plist_1"] }),
    ).toEqual(["prod_1"]);
    expect(
      graph.mock.calls
        .filter(([args]) => args.entity === "price")
        .map(([args]) => args.pagination),
    ).toEqual([
      { skip: 0, take: 500 },
      { skip: 500, take: 500 },
    ]);
  });
});

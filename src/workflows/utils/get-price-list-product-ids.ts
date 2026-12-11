import type { EmitPriceListProductEventsWorkflowInput } from "../types";

// The fields read from the price and price_set rows Query returns.
type Rows = {
  price_set_id?: unknown;
  variant?: { product_id?: unknown } | null;
}[];

// The slice of Query used here, so unit tests can pass a plain object.
export type PriceListProductsQuery = {
  graph: (args: Record<string, unknown>) => Promise<{ data: Rows }>;
};

const PAGE = 500;

const unique = (values: string[]): string[] => [...new Set(values)];

const chunks = (ids: string[]): string[][] => {
  const out: string[][] = [];
  for (let i = 0; i < ids.length; i += PAGE) {
    out.push(ids.slice(i, i + PAGE));
  }

  return out;
};

const strings = (values: unknown[]): string[] =>
  values.filter(
    (value): value is string => typeof value === "string" && !!value,
  );

// Prices are not filtered by id but by list, so they are read page by page.
async function priceSetIdsOfPriceLists(
  query: PriceListProductsQuery,
  ids: string[],
  withDeleted: boolean,
): Promise<string[]> {
  const priceSetIds: string[] = [];
  for (const chunk of chunks(unique(ids))) {
    for (let skip = 0; ; skip += PAGE) {
      const { data } = await query.graph({
        entity: "price",
        fields: ["id", "price_set_id"],
        filters: { price_list_id: chunk },
        pagination: { skip, take: PAGE },
        ...(withDeleted ? { withDeleted: true } : {}),
      });

      priceSetIds.push(...strings(data.map((price) => price.price_set_id)));
      if (data.length < PAGE) {
        break;
      }
    }
  }

  return priceSetIds;
}

async function productIdsOfPriceSets(
  query: PriceListProductsQuery,
  ids: string[],
): Promise<string[]> {
  const productIds: string[] = [];
  for (const chunk of chunks(unique(ids))) {
    const { data } = await query.graph({
      entity: "price_set",
      fields: ["id", "variant.product_id"],
      filters: { id: chunk },
    });

    productIds.push(...strings(data.map((row) => row.variant?.product_id)));
  }

  return productIds;
}

// The products whose price the given price lists and price sets set, sorted.
// Price sets without a variant (shipping options) are skipped.
export async function getPriceListProductIds(
  query: PriceListProductsQuery,
  {
    price_list_ids = [],
    price_set_ids = [],
    with_deleted = false,
  }: EmitPriceListProductEventsWorkflowInput,
): Promise<string[]> {
  const priceSetIds = [
    ...price_set_ids,
    ...(price_list_ids.length
      ? await priceSetIdsOfPriceLists(query, price_list_ids, with_deleted)
      : []),
  ];

  if (!priceSetIds.length) {
    return [];
  }

  return unique(await productIdsOfPriceSets(query, priceSetIds)).sort();
}

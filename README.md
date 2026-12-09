# @topo-js/medusa-plugin-price-list-product-events

Medusa 2 plugin that emits `product.updated` for every product a price list change affects, so everything that already listens to `product.updated` (a search index, a "sale only" filter, product feeds, sitemaps, storefront caches) picks up the new price.

A price list changes what products cost without touching the products: Medusa emits `price-list.*` events but no product event, and a list that starts or ends on a date changes prices with no event at all. This plugin closes both gaps.

| When                                                                    | Products announced                                                        |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `price-list.created`, `price-list.updated` (status, type, dates, rules) | every product with a price in the list                                    |
| `price-list.deleted`                                                    | every product the list had prices for (read from its soft-deleted prices) |
| `price-list.prices_added`, `prices_updated`, `prices_removed`           | the products of the changed prices only                                   |
| An active list's `starts_at` or `ends_at` passes (job, every 5 minutes) | every product with a price in the list                                    |

Each product gets its own event with core's payload, `{ id: "prod_..." }`, exactly like `updateProductsWorkflow` emits, so any subscriber written for core's `product.updated` works unchanged.

## Install

```bash
npm install @topo-js/medusa-plugin-price-list-product-events
```

```ts
// medusa-config.ts
module.exports = defineConfig({
  // ...
  plugins: ["@topo-js/medusa-plugin-price-list-product-events"],
});
```

No options and no migrations: the plugin has no tables.

## How it works

- **Subscriber** `price-list-product-events` listens to the six `price-list.*` events and runs `emitPriceListProductEventsWorkflow`.
- **Scheduled job** `price-list-product-events-dates` runs every 5 minutes and looks back 10 minutes (twice the schedule, so a late run still sees the date) for active price lists whose `starts_at` or `ends_at` passed, and runs the same workflow for them. A date that passes while the server is down for longer than 10 minutes is missed until those products change again.
- **Workflow** `emitPriceListProductEventsWorkflow` resolves price lists → prices → price sets → variants → products with Query, then emits one `product.updated` per product with `emitEventStep` (grouped with the workflow, so nothing is emitted if it fails).

A list with thousands of products emits thousands of events, as a bulk product edit in the admin does. Subscribers that do per-event work (a webhook per product, for instance) should batch or debounce it.

### With `@topo-js/medusa-plugin-storefront-revalidate`

That plugin already revalidates price list changes on its own. With both installed, a price list change revalidates the storefront twice (once from `price-list.*`, once from the `product.updated` this plugin emits). That is harmless, only redundant.

## Workflows

```ts
import { emitPriceListProductEventsWorkflow } from "@topo-js/medusa-plugin-price-list-product-events/workflows";

const { result } = await emitPriceListProductEventsWorkflow(container).run({
  input: { price_list_ids: ["plist_123"] },
});
// result: { product_ids: ["prod_1", "prod_2"] }
```

| Workflow                             | Input                                                                                                                                                                     |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `emitPriceListProductEventsWorkflow` | `price_list_ids?` (every product in these lists), `price_set_ids?` (the products of these price sets), `with_deleted?` (also read soft-deleted prices, for deleted lists) |

Step: `getPriceListProductIdsStep`, the product ids of the given lists and price sets, sorted and unique. The same lookup is exported as a plain function, `getPriceListProductIds(query, input)`.

Run the workflow yourself when you change prices outside the price list workflows, for example from an import that writes prices with the Pricing Module directly.

## Extend

The workflow exposes one hook, `priceListProductsResolved`, called with the resolved products before the events are emitted:

| Hook                        | Input                                              |
| --------------------------- | -------------------------------------------------- |
| `priceListProductsResolved` | `{ product_ids, price_list_ids?, price_set_ids? }` |

```ts
// src/workflows/hooks/price-list-products-resolved.ts
import { emitPriceListProductEventsWorkflow } from "@topo-js/medusa-plugin-price-list-product-events/workflows";

emitPriceListProductEventsWorkflow.hooks.priceListProductsResolved(
  async ({ product_ids }, { container }) => {
    const logger = container.resolve("logger");
    logger.info(`Price lists changed ${product_ids.length} products`);
  },
);
```

## Development

```bash
npm install
npm run build                       # medusa plugin:build, into .medusa/server
npm run lint
npm run typecheck
npm run test:unit
npm run test:integration:http       # needs Postgres and a build; CI runs it on every push
```

The HTTP integration tests boot a bare Medusa app (`integration-tests/app/medusa-config.ts`) that loads the plugin from its build, subscribe to `product.updated` and change price lists through the admin API. Run `npm run build` first. They create their own database with `DB_HOST`, `DB_PORT`, `DB_USERNAME` and `DB_PASSWORD`.

To try it in a Medusa app while developing, run `npx medusa plugin:publish` here and `npx medusa plugin:add @topo-js/medusa-plugin-price-list-product-events` in the app, then `npm run dev` here to rebuild on change.

## Release

```bash
npm version minor        # or patch / major
git push --follow-tags   # the Release workflow publishes the tag to npm
```

The workflow publishes with npm [Trusted Publishing](https://docs.npmjs.com/trusted-publishers), no token: the package's settings on npmjs.com trust this repository and `release.yml`.

## License

MIT

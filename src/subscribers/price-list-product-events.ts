import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework";
import { emitInputForPriceListEvent, PRICE_LIST_EVENTS } from "../utils/events";
import { emitPriceListProductEventsWorkflow } from "../workflows/emit-price-list-product-events";

// A price list change (admin, import, sync, API) changes what products cost
// without touching the products: this announces them as product.updated.
export default async function priceListProductEventsHandler({
  event: { name, data },
  container,
}: SubscriberArgs<unknown>) {
  const input = emitInputForPriceListEvent(name, data);
  if (!input) {
    return;
  }

  await emitPriceListProductEventsWorkflow(container).run({ input });
}

export const config: SubscriberConfig = {
  event: PRICE_LIST_EVENTS,
  // Explicit id: Medusa otherwise infers it from the function name, which could
  // collide with a project's own subscriber.
  context: { subscriberId: "price-list-product-events" },
};

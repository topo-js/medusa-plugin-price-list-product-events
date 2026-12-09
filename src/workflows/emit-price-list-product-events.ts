import { emitEventStep } from "@medusajs/medusa/core-flows";
import { ProductWorkflowEvents } from "@medusajs/framework/utils";
import {
  createHook,
  createWorkflow,
  transform,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk";
import { getPriceListProductIdsStep } from "./steps/get-price-list-product-ids";
import type {
  EmitPriceListProductEventsWorkflowInput,
  EmitPriceListProductEventsWorkflowOutput,
} from "./types";

export const emitPriceListProductEventsWorkflowId =
  "emit-price-list-product-events";

// Emits product.updated for every product whose price the given price lists or
// price sets set, one event per product as core does ({ id }), so the search
// index, feeds, sitemaps and storefront caches that listen to product.updated
// pick up the new price.
export const emitPriceListProductEventsWorkflow = createWorkflow(
  emitPriceListProductEventsWorkflowId,
  (input: EmitPriceListProductEventsWorkflowInput) => {
    const productIds = getPriceListProductIdsStep(input);

    const priceListProductsResolved = createHook("priceListProductsResolved", {
      product_ids: productIds,
      price_list_ids: input.price_list_ids,
      price_set_ids: input.price_set_ids,
    });

    const eventData = transform({ productIds }, ({ productIds }) =>
      productIds.map((id) => ({ id })),
    );

    emitEventStep({
      eventName: ProductWorkflowEvents.UPDATED,
      data: eventData,
    });

    const output = transform(
      { productIds },
      ({ productIds }): EmitPriceListProductEventsWorkflowOutput => ({
        product_ids: productIds,
      }),
    );

    return new WorkflowResponse(output, {
      hooks: [priceListProductsResolved],
    });
  },
);

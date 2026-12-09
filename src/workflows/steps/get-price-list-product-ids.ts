import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk";
import type { EmitPriceListProductEventsWorkflowInput } from "../types";
import {
  getPriceListProductIds,
  type PriceListProductsQuery,
} from "../utils/get-price-list-product-ids";

export type GetPriceListProductIdsStepInput =
  EmitPriceListProductEventsWorkflowInput;

export const getPriceListProductIdsStepId = "get-price-list-product-ids";

// The products whose price the given price lists or price sets set.
export const getPriceListProductIdsStep = createStep(
  getPriceListProductIdsStepId,
  async (input: GetPriceListProductIdsStepInput, { container }) => {
    const query = container.resolve(
      ContainerRegistrationKeys.QUERY,
    ) as unknown as PriceListProductsQuery;

    return new StepResponse(await getPriceListProductIds(query, input));
  },
);

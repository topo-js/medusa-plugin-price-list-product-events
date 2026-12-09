import { PriceListWorkflowEvents } from "@medusajs/framework/utils";
import type { EmitPriceListProductEventsWorkflowInput } from "../workflows/types";

// Every price list event that can change what a product costs.
export const PRICE_LIST_EVENTS: string[] = [
  PriceListWorkflowEvents.CREATED,
  PriceListWorkflowEvents.UPDATED,
  PriceListWorkflowEvents.DELETED,
  PriceListWorkflowEvents.PRICES_ADDED,
  PriceListWorkflowEvents.PRICES_UPDATED,
  PriceListWorkflowEvents.PRICES_REMOVED,
];

const PRICE_EVENTS: string[] = [
  PriceListWorkflowEvents.PRICES_ADDED,
  PriceListWorkflowEvents.PRICES_UPDATED,
  PriceListWorkflowEvents.PRICES_REMOVED,
];

type EventPayload = { id?: string | string[]; price_set_ids?: string[] };

// Core events carry one payload ({ id }); some emitters send a list of them or
// a list of ids ({ id: [...] }).
const payloadsOf = (data: unknown): EventPayload[] =>
  ([] as unknown[])
    .concat(data)
    .filter(
      (payload): payload is EventPayload =>
        !!payload && typeof payload === "object",
    );

const strings = (values: unknown[]): string[] =>
  values.filter(
    (value): value is string => typeof value === "string" && !!value,
  );

// The emitPriceListProductEventsWorkflow input for a price list event, or null
// to ignore it.
export function emitInputForPriceListEvent(
  name: string,
  data: unknown,
): EmitPriceListProductEventsWorkflowInput | null {
  const payloads = payloadsOf(data);

  if (PRICE_EVENTS.includes(name)) {
    // The payload names the price sets whose prices changed: their products.
    const priceSetIds = strings(
      payloads.flatMap((payload) => payload.price_set_ids ?? []),
    );

    return priceSetIds.length ? { price_set_ids: priceSetIds } : null;
  }

  if (!PRICE_LIST_EVENTS.includes(name)) {
    return null;
  }

  const priceListIds = strings(
    payloads.flatMap((payload) => ([] as unknown[]).concat(payload.id)),
  );

  if (!priceListIds.length) {
    return null;
  }

  // Created, updated (status, type, dates, rules) or deleted: every product in
  // the list. Deleting a list soft-deletes its prices, so they are still found.
  return name === PriceListWorkflowEvents.DELETED
    ? { price_list_ids: priceListIds, with_deleted: true }
    : { price_list_ids: priceListIds };
}

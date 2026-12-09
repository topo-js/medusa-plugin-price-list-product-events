import type { MedusaContainer } from "@medusajs/framework/types";
import {
  ContainerRegistrationKeys,
  PriceListStatus,
} from "@medusajs/framework/utils";
import {
  PRICE_LIST_DATES_WINDOW_MS,
  priceListsCrossingDate,
} from "../utils/price-lists";
import { emitPriceListProductEventsWorkflow } from "../workflows/emit-price-list-product-events";

// An active price list that starts or ends on a date changes prices with no
// event at all: this announces its products when the date passes. A date that
// passes while the server is down for longer than the window is missed.
export default async function priceListProductEventsDatesJob(
  container: MedusaContainer,
) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const { data: priceLists } = await query.graph({
    entity: "price_list",
    fields: ["id", "starts_at", "ends_at"],
    filters: { status: PriceListStatus.ACTIVE },
  });

  const now = new Date();
  const due = priceListsCrossingDate(
    priceLists,
    new Date(now.getTime() - PRICE_LIST_DATES_WINDOW_MS),
    now,
  );

  if (!due.length) {
    return;
  }

  await emitPriceListProductEventsWorkflow(container).run({
    input: { price_list_ids: due.map((priceList) => priceList.id) },
  });
}

export const config = {
  name: "price-list-product-events-dates",
  schedule: "*/5 * * * *",
};

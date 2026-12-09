export type EmitPriceListProductEventsWorkflowInput = {
  // Price lists whose every product's price may have changed.
  price_list_ids?: string[];
  // Price sets (one per variant) whose price list prices changed.
  price_set_ids?: string[];
  // Also read the prices of deleted price lists: deleting a list soft-deletes
  // its prices, so this finds the products it used to discount.
  with_deleted?: boolean;
};

export type EmitPriceListProductEventsWorkflowOutput = {
  // Products announced with product.updated, sorted.
  product_ids: string[];
};

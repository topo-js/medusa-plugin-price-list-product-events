import { emitInputForPriceListEvent, PRICE_LIST_EVENTS } from "../events";

describe("PRICE_LIST_EVENTS", () => {
  it("lists every price list event", () => {
    expect(PRICE_LIST_EVENTS).toEqual([
      "price-list.created",
      "price-list.updated",
      "price-list.deleted",
      "price-list.prices_added",
      "price-list.prices_updated",
      "price-list.prices_removed",
    ]);
  });
});

describe("emitInputForPriceListEvent", () => {
  it.each(["price-list.created", "price-list.updated"])(
    "resolves %s through the whole list",
    (name) => {
      expect(emitInputForPriceListEvent(name, { id: "plist_1" })).toEqual({
        price_list_ids: ["plist_1"],
      });
    },
  );

  it("reads deleted lists with their soft-deleted prices", () => {
    expect(
      emitInputForPriceListEvent("price-list.deleted", [
        { id: "plist_1" },
        { id: "plist_2" },
      ]),
    ).toEqual({ price_list_ids: ["plist_1", "plist_2"], with_deleted: true });
  });

  it.each([
    "price-list.prices_added",
    "price-list.prices_updated",
    "price-list.prices_removed",
  ])("resolves %s through its price sets only", (name) => {
    expect(
      emitInputForPriceListEvent(name, {
        id: "plist_1",
        price_set_ids: ["pset_1", "pset_2"],
      }),
    ).toEqual({ price_set_ids: ["pset_1", "pset_2"] });
  });

  it("accepts a list of ids in one payload", () => {
    expect(
      emitInputForPriceListEvent("price-list.updated", {
        id: ["plist_1", "plist_2"],
      }),
    ).toEqual({ price_list_ids: ["plist_1", "plist_2"] });
  });

  it("ignores empty payloads and other events", () => {
    expect(emitInputForPriceListEvent("price-list.updated", {})).toBeNull();
    expect(emitInputForPriceListEvent("price-list.updated", null)).toBeNull();
    expect(
      emitInputForPriceListEvent("price-list.prices_added", { id: "plist_1" }),
    ).toBeNull();
    expect(
      emitInputForPriceListEvent("product.updated", { id: "prod_1" }),
    ).toBeNull();
  });
});

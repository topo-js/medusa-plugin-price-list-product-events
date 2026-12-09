// How far back the dates job looks: twice its 5 minute schedule, so a late run
// still sees the date. Announcing a product twice only refreshes it twice.
export const PRICE_LIST_DATES_WINDOW_MS = 10 * 60 * 1000;

type DatedPriceList = {
  id: string;
  starts_at?: string | Date | null;
  ends_at?: string | Date | null;
};

// Price lists whose start or end date falls in (from, to]: their prices just
// started or stopped applying, with no event to say so.
export function priceListsCrossingDate<T extends DatedPriceList>(
  priceLists: T[],
  from: Date,
  to: Date,
): T[] {
  const crossed = (value?: string | Date | null) => {
    if (!value) {
      return false;
    }

    const at = new Date(value).getTime();
    return at > from.getTime() && at <= to.getTime();
  };

  return priceLists.filter(
    (priceList) => crossed(priceList.starts_at) || crossed(priceList.ends_at),
  );
}

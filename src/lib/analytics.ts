type AnalyticsEvent =
  | "view_item"
  | "select_variant"
  | "add_to_cart"
  | "begin_checkout"
  | "purchase";

/** Privacy-conscious events. Never include name, phone, or address. */
export function track(event: AnalyticsEvent, props: Record<string, string | number | undefined>) {
  if (typeof window === "undefined") return;
  const detail = { event, ...props };
  window.dispatchEvent(new CustomEvent("sadeel-analytics", { detail }));
}

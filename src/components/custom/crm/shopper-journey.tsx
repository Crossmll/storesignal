"use client";

import Link from "next/link";
import {
  IconChevronRight,
  IconCreditCard,
  IconEye,
  IconMessageChatbot,
  IconPhoto,
  IconRepeat,
  IconSearch,
  IconShoppingBag,
  IconShoppingCart,
  IconSpeakerphone,
  type Icon,
} from "@tabler/icons-react";

import {
  Panel,
  Row,
  TonePill,
  activityTime,
} from "@/components/custom/crm/detail-panels";
import { LoadingState } from "@/components/custom/loading-state";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Spinner } from "@/components/ui/spinner";
import {
  capitalizeText,
  custructTimeInHumanReadableFormat,
  formatDateTime,
  formatPrice,
  getThreadHref,
} from "@/lib/helpers";
import { cn } from "@/lib/utils";
import {
  FetchShopperJourney,
  type JourneyEvent,
  type JourneyProduct,
  type JourneySummary,
  type JourneyVisit,
  type Shopper,
} from "@/redux/api-slice/customer-slice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";

/** Engaged time as "45s", "2m 10s" or "1h 5m". */
export function formatEngaged(ms: number) {
  const seconds = Math.round(ms / 1000);
  return seconds < 3600
    ? custructTimeInHumanReadableFormat(seconds, "seconds")
    : custructTimeInHumanReadableFormat(Math.round(seconds / 60), "minutes");
}

/** The product's name; the backend sends null once it left the store. */
function productName(product: JourneyProduct) {
  return product ? product.name : "Product No Longer Available";
}

/** UTM tags that plain title case gets wrong ("Cpc", "Youtube"). */
const UTM_NAMES: Record<string, string> = {
  fb: "Facebook",
  ig: "Instagram",
  yt: "YouTube",
  youtube: "YouTube",
  tiktok: "TikTok",
  linkedin: "LinkedIn",
  whatsapp: "WhatsApp",
  cpc: "Paid Search",
  ppc: "Paid Search",
  paid_social: "Paid Social",
  sms: "SMS",
};

/** One UTM tag as people say it: "winter_sale" → "Winter Sale". */
function utmLabel(tag: string) {
  const key = tag.trim().toLowerCase();
  return UTM_NAMES[key] ?? capitalizeText(key);
}

/**
 * Where the visit came from, readable: "Instagram (Social) · Winter Sale
 * Campaign" from its UTM tags, else the referring site, else "Direct".
 */
function visitSource(visit: JourneyVisit) {
  const [source, medium] = [visit.utm_source, visit.utm_medium].map((tag) =>
    tag ? utmLabel(tag) : "",
  );
  const from = source && medium ? `${source} (${medium})` : source || medium;
  const campaign = visit.utm_campaign ? utmLabel(visit.utm_campaign) : "";
  const utm = [
    from,
    campaign && !/campaign$/i.test(campaign)
      ? `${campaign} Campaign`
      : campaign,
  ]
    .filter(Boolean)
    .join(" · ");
  if (utm) return utm;
  if (!visit.referrer) return "Direct";
  try {
    return new URL(visit.referrer).hostname.replace(/^www\./, "");
  } catch {
    return visit.referrer;
  }
}

const regionNames = new Intl.DisplayNames(["en"], { type: "region" });

/** A country code as its name, "IN" → "India"; the code if unknown. */
export function countryName(code: string | null | undefined) {
  if (!code) return "";
  try {
    return regionNames.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

const languageNames = new Intl.DisplayNames(["en"], { type: "language" });

/** A browser language as its name, "en-IN" → "English (India)". */
function languageName(code: string) {
  if (!code) return "";
  try {
    return languageNames.of(code) ?? code;
  } catch {
    return code;
  }
}

/** A product's picture, or a placeholder when it has none. */
export function ProductThumb({ image }: { image?: string | null }) {
  return (
    <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted text-muted-foreground">
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" className="size-full object-cover" />
      ) : (
        <IconPhoto className="size-4" />
      )}
    </span>
  );
}

/** The header badge for a shopper who came back; the backend decides. */
export function ReturningBadge({
  summary,
}: {
  summary: JourneySummary | null;
}) {
  if (!summary?.returning) return null;
  return (
    <TonePill tone="info">
      <IconRepeat />
      Returning
    </TonePill>
  );
}

const CART_ACTIONS: Record<string, string> = {
  add: "Added To Cart",
  remove: "Removed From Cart",
  update: "Changed Cart",
};

/** What one event says; null for a type this screen doesn't know yet. */
function eventText(
  event: JourneyEvent,
): { icon: Icon; title: string; detail: string; href?: string } | null {
  switch (event.type) {
    case "page_view":
      return {
        icon: IconEye,
        title:
          event.page_type === "product"
            ? productName(event.product)
            : `${capitalizeText(event.page_type)} Page`,
        detail: [
          `Viewed for ${formatEngaged(event.engaged_ms)}`,
          event.size_chart_opens > 0
            ? `Opened Size Chart${event.size_chart_opens > 1 ? ` ×${event.size_chart_opens}` : ""}`
            : null,
        ]
          .filter(Boolean)
          .join(" · "),
      };
    case "search":
      return {
        icon: IconSearch,
        title: `Searched “${event.term}”`,
        detail: `${event.results_count} result${event.results_count === 1 ? "" : "s"}`,
      };
    case "cart_change":
      return {
        icon: IconShoppingCart,
        title: CART_ACTIONS[event.action] ?? capitalizeText(event.action),
        detail: [
          productName(event.product),
          event.variant?.name,
          `Qty ${event.quantity}`,
          formatPrice(event.unit_price, event.currency),
          event.source === "page" ? null : `via ${event.source}`,
        ]
          .filter(Boolean)
          .join(" · "),
      };
    case "checkout_step":
      return {
        icon: IconCreditCard,
        title: `Checkout ${capitalizeText(event.step)}`,
        detail: event.order_external_id
          ? `Order ${event.order_external_id}`
          : "",
      };
    case "chat":
      return {
        icon: IconMessageChatbot,
        title: "Started A Chat",
        detail: event.title,
        href: getThreadHref(event.thread_id, event.is_active),
      };
    case "suggestion":
      return {
        icon: IconSpeakerphone,
        title: `Proactive Message ${event.event_type === "clicked" ? "Clicked" : "Shown"}`,
        detail: [
          event.suggestion,
          event.surface ? `on ${capitalizeText(event.surface)}` : null,
        ]
          .filter(Boolean)
          .join(" · "),
      };
    case "order":
      // Just the name and a link: the Orders panel shows the total.
      return {
        icon: IconShoppingBag,
        title: `Placed Order ${event.name}`,
        detail: "",
        href: event.order_id ? `/crm/orders/${event.order_id}` : undefined,
      };
    default:
      return null;
  }
}

function JourneyEventItem({ event }: { event: JourneyEvent }) {
  const text = eventText(event);
  if (!text) return null;
  const Icon = text.icon;
  const productView =
    event.type === "page_view" && event.page_type === "product" ? event : null;

  const body = (
    <>
      {productView ? (
        <ProductThumb image={productView.product?.image} />
      ) : (
        <span className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
          <Icon className="size-3.5" />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">{text.title}</span>
        {text.detail ? (
          <span className="block truncate text-xs text-muted-foreground">
            {text.detail}
          </span>
        ) : null}
        {productView?.variants.length || productView?.hesitated ? (
          <span className="mt-1 flex flex-wrap gap-1">
            {productView.hesitated ? (
              <TonePill tone="warning">Hesitated</TonePill>
            ) : null}
            {productView.variants.map((variant, index) => (
              <TonePill key={`${variant.external_id}-${index}`} tone="neutral">
                {variant.name} · {formatEngaged(variant.engaged_ms)}
              </TonePill>
            ))}
          </span>
        ) : null}
      </span>
    </>
  );

  return (
    <li>
      {text.href ? (
        <Link
          href={text.href}
          className="flex items-start gap-3 rounded-md px-2 py-1.5 hover:bg-muted/60"
        >
          {body}
        </Link>
      ) : (
        <div className="flex items-start gap-3 px-2 py-1.5">{body}</div>
      )}
    </li>
  );
}

function VisitItem({ visit }: { visit: JourneyVisit }) {
  return (
    <Collapsible asChild>
      <li>
        <CollapsibleTrigger className="group flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted/60">
          <IconChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[state=open]:rotate-90" />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-medium">
              {formatDateTime(visit.started_at)}
            </span>
            <span className="block truncate text-xs text-muted-foreground">
              {[
                capitalizeText(visit.device_type),
                countryName(visit.country),
                visitSource(visit),
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </span>
          <span className="shrink-0 text-sm tabular-nums">
            <span className="sr-only">Time on site </span>
            {formatEngaged(visit.engaged_ms)}
          </span>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <ol className="flex flex-col pr-2 pb-3 pl-9">
            {visit.events.map((event, index) => (
              <JourneyEventItem key={`${event.type}-${index}`} event={event} />
            ))}
          </ol>
        </CollapsibleContent>
      </li>
    </Collapsible>
  );
}

/** The shopper's visits, newest first, each opening to what they did. */
export function ShoppingJourneyPanel({
  storeCode,
  shopper,
  summary,
  summaryFailed,
}: {
  storeCode: string;
  shopper: Shopper;
  summary: JourneySummary | null;
  summaryFailed: boolean;
}) {
  const dispatch = useAppDispatch();
  const {
    FetchShopperJourneyData: journey,
    FetchShopperJourneyIsLoading: isLoading,
    FetchShopperJourneyIsSuccess: isSuccess,
    FetchShopperJourneyIsError: error,
    FetchShopperJourneyPage: page,
  } = useAppSelector(
    (state) => state.GetCustomerReducer.FetchShopperJourneyState,
  );
  const visits = journey.results;
  const facts = summary?.first_seen
    ? [
        { label: "First Seen", value: activityTime(summary.first_seen) },
        {
          label: "Last Seen",
          value: summary.last_seen ? activityTime(summary.last_seen) : "—",
        },
        { label: "Visits", value: summary.visits.toLocaleString() },
        { label: "Time On Site", value: formatEngaged(summary.engaged_ms) },
      ]
    : [];

  return (
    <Panel title="Shopping Journey">
      {facts.length ? (
        <dl className="grid grid-cols-2 gap-3 border-b px-4 py-3 sm:grid-cols-4">
          {facts.map((fact) => (
            <div key={fact.label}>
              <dt className="text-xs text-muted-foreground">{fact.label}</dt>
              <dd className="text-sm font-medium tabular-nums">{fact.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      {summaryFailed ? (
        <p className="border-b px-4 py-2 text-xs text-muted-foreground">
          Couldn&apos;t load the journey numbers, product interest and insights.
        </p>
      ) : null}

      {visits.length ? (
        <>
          <ul className="divide-y">
            {visits.map((visit) => (
              <VisitItem key={visit.id} visit={visit} />
            ))}
          </ul>
          {error ? (
            <p className="px-4 pt-3 text-center text-sm text-destructive">
              Couldn&apos;t load more visits.
            </p>
          ) : null}
          {journey.next ? (
            <div className="flex justify-center border-t px-4 py-3">
              <Button
                variant="outline"
                size="sm"
                disabled={isLoading}
                onClick={() =>
                  dispatch(
                    FetchShopperJourney({
                      storeCode,
                      shopper,
                      page: page + 1,
                    }),
                  )
                }
              >
                {isLoading ? <Spinner data-icon="inline-start" /> : null}
                Load More
              </Button>
            </div>
          ) : null}
        </>
      ) : error ? (
        <p className="px-4 py-6 text-center text-sm text-muted-foreground">
          Couldn&apos;t load this shopper&apos;s journey.
        </p>
      ) : isSuccess ? (
        <p className="px-4 py-6 text-center text-sm text-muted-foreground">
          No tracked visits yet.
        </p>
      ) : (
        <LoadingState label="Loading journey…" />
      )}
    </Panel>
  );
}

/** Most-viewed products, what they viewed next, and what they searched. */
export function ProductInterestPanel({ summary }: { summary: JourneySummary }) {
  const { products, flow, searches } = summary;
  if (!products.length && !flow.length && !searches.length) return null;

  return (
    <Panel title="Product Interest">
      {products.length ? (
        <ul className="divide-y">
          {products.map((item, index) => {
            const top = item.variants[0]?.variant;
            return (
              <li key={index} className="flex items-center gap-3 px-4 py-3">
                <ProductThumb image={item.product?.image} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">
                    {productName(item.product)}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {[
                      `${item.views} view${item.views === 1 ? "" : "s"}`,
                      `last ${activityTime(item.last_viewed_at)}`,
                      top ? `mostly ${top.name}` : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                <span className="shrink-0 text-sm font-medium tabular-nums">
                  {formatEngaged(item.engaged_ms)}
                </span>
              </li>
            );
          })}
        </ul>
      ) : null}

      {flow.length ? (
        <div className="border-t px-4 py-3">
          <h4 className="mb-2 text-xs font-medium text-muted-foreground">
            Viewed Next
          </h4>
          <ul className="flex flex-col gap-2">
            {flow.map((pair, index) => (
              <li key={index} className="flex items-center gap-2 text-sm">
                <span className="min-w-0 flex-1 truncate">
                  {productName(pair.from)} → {productName(pair.to)}
                </span>
                <TonePill tone={pair.same_category ? "info" : "misc"}>
                  {pair.same_category ? "Compared" : "Paired With"}
                </TonePill>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  ×{pair.times}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {searches.length ? (
        <div className="border-t px-4 py-3">
          <h4 className="mb-2 text-xs font-medium text-muted-foreground">
            Searches
          </h4>
          <ul className="flex flex-col gap-2">
            {searches.map((search) => (
              <li key={search.term} className="flex items-center gap-2 text-sm">
                <span className="min-w-0 flex-1 truncate">{search.term}</span>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  ×{search.times} · {activityTime(search.last_at)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </Panel>
  );
}

/** value_label, else number + unit, else the free text. */
function insightValue(insight: JourneySummary["insights"][number]) {
  if (insight.value_label) return insight.value_label;
  if (insight.number !== null) {
    return `${insight.number.toLocaleString()} ${insight.unit}`.trim();
  }
  return insight.text;
}

/** "$10.00 – $50.00", or one price when both ends are the same. */
function priceRange(range: NonNullable<JourneySummary["price_range"]>) {
  const min = formatPrice(range.min, range.currency);
  const max = formatPrice(range.max, range.currency);
  return min === max ? min : `${min} – ${max}`;
}

/**
 * Who the shopper is, at a glance: why they didn't buy (pinned, linked to the
 * chat), their tastes, the proactive messages they clicked and what their
 * chats revealed.
 */
export function ShopperInsightsPanel({ summary }: { summary: JourneySummary }) {
  const {
    not_bought_reason: reason,
    // Defaults keep the page up against a backend without these lists yet.
    favourite_categories: categories = [],
    usual_size: size,
    price_range: prices,
    proactive_that_worked: proactive = [],
    insights,
  } = summary;
  const hasFacts = Boolean(categories.length || size || prices);
  if (!reason && !hasFacts && !proactive.length && !insights.length) {
    return null;
  }

  return (
    <Panel title="Shopper Insights">
      {reason ? (
        <Link
          href={`/threads/${reason.thread_id}`}
          className="flex items-center gap-3 border-b bg-amber-50/60 px-4 py-3 hover:bg-amber-50 dark:bg-amber-950/30 dark:hover:bg-amber-950/50"
        >
          {reason.product ? (
            <ProductThumb image={reason.product.image} />
          ) : null}
          <span className="min-w-0 flex-1">
            <span className="block text-xs text-muted-foreground">
              Why They Didn&apos;t Buy
            </span>
            <span className="block text-sm font-medium">
              {reason.value_label}
            </span>
            <span className="block truncate text-xs text-muted-foreground">
              {[
                reason.product ? productName(reason.product) : null,
                activityTime(reason.at),
              ]
                .filter(Boolean)
                .join(" · ")}
            </span>
          </span>
          <IconChevronRight className="size-4 shrink-0 text-muted-foreground" />
        </Link>
      ) : null}

      {hasFacts ? (
        <div className="flex flex-col gap-2.5 px-4 py-3">
          {categories.length ? (
            <Row label="Favourite Categories">
              {categories.map((category) => category.name).join(", ")}
            </Row>
          ) : null}
          {size ? (
            <Row label="Usual Size">
              {size.value}
              <span className="text-muted-foreground">
                {size.from === "orders" ? " from orders" : " from cart adds"}
              </span>
            </Row>
          ) : null}
          {prices ? <Row label="Price Range">{priceRange(prices)}</Row> : null}
        </div>
      ) : null}

      {proactive.length ? (
        <div className={cn("px-4 py-3", hasFacts && "border-t")}>
          <h4 className="mb-2 text-xs font-medium text-muted-foreground">
            Proactive Messages That Worked
          </h4>
          <ul className="flex flex-col gap-2">
            {proactive.map((message) => (
              <li
                key={message.suggestion}
                className="flex items-center gap-2 text-sm"
              >
                <span className="min-w-0 flex-1 truncate">
                  {message.suggestion}
                </span>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  {message.clicks} click{message.clicks === 1 ? "" : "s"} ·{" "}
                  {activityTime(message.last_at)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {insights.length ? (
        <ul
          className={cn(
            "flex flex-wrap gap-1.5 px-4 py-3",
            (hasFacts || proactive.length > 0) && "border-t",
          )}
        >
          {insights.map((insight) => {
            const text = `${insight.label}: ${insightValue(insight)}`;
            return (
              <li key={insight.key} className="max-w-full">
                <Link
                  href={`/threads/${insight.thread_id}`}
                  title={text}
                  className="flex max-w-full rounded-md hover:underline"
                >
                  <TonePill tone="topic" className="max-w-full">
                    <span className="min-w-0 truncate">{text}</span>
                  </TonePill>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
    </Panel>
  );
}

/** The IP, place, device and browser of the shopper's newest visit. */
export function VisitorDetailsPanel({ summary }: { summary: JourneySummary }) {
  const visit = summary.last_visit;
  if (!visit) return null;
  const location = [visit.city, countryName(visit.country)]
    .filter(Boolean)
    .join(", ");
  const device = [capitalizeText(visit.device_type), visit.os]
    .filter(Boolean)
    .join(" · ");
  const language = languageName(visit.language);

  return (
    <Panel
      title="Visitor Details"
      action={<span className="text-xs text-muted-foreground">Last Visit</span>}
    >
      <div className="flex flex-col gap-2.5 px-4 py-3">
        <Row label="IP Address">{visit.ip_address || "Not Recorded"}</Row>
        {location ? <Row label="Location">{location}</Row> : null}
        {device ? <Row label="Device">{device}</Row> : null}
        {visit.browser ? <Row label="Browser">{visit.browser}</Row> : null}
        {language ? <Row label="Language">{language}</Row> : null}
        {visit.currency ? <Row label="Currency">{visit.currency}</Row> : null}
      </div>
    </Panel>
  );
}

import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  CalendarDays,
  MapPin,
  Search,
  FileText,
  ListChecks,
  Trophy,
  Users,
} from "lucide-react";
import { useEvents, regStatus, type EventItem } from "@/api/events";
import { eventPhase, groupBySeason } from "@/lib/season";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { buttonVariants } from "@/components/ui/button";
import { formatDateRangeTR, formatDateTR } from "@/lib/format";
import { cn } from "@/lib/utils";
import { EventMediaLinks } from "@/components/events/EventMediaLinks";

function PdfLink({ href, label }: { href?: string; label: string }) {
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
    >
      <FileText /> {label}
    </a>
  );
}

/**
 * Kartın rengi = kayıt durumu (görüşmede istenen):
 *  yeşil       → kayıt açık ("buraya kayıt olabilirim")
 *  mor taralı  → kayıt henüz açılmadı (haritadaki yasak bölge gibi)
 *  kırmızı     → kayıt kapandı ya da yarış bitti
 */
type Tone = "open" | "soon" | "closed";

function eventTone(e: EventItem, now: Date): { tone: Tone; label: string } {
  if (eventPhase(e, now) === "past") return { tone: "closed", label: "Yarış tamamlandı" };
  const status = regStatus(e, now);
  if (status === "open") return { tone: "open", label: "Kayıt açık" };
  if (status === "not_started") {
    const at = e.registration_start_at ? formatDateTR(e.registration_start_at) : "";
    return { tone: "soon", label: at ? `Kayıt ${at} tarihinde açılır` : "Kayıt henüz açılmadı" };
  }
  return { tone: "closed", label: "Kayıt kapandı" };
}

/** Mor çapraz tarama (oryantiring haritasındaki yasak bölge işareti gibi). */
const HATCH_STYLE: React.CSSProperties = {
  backgroundImage:
    "repeating-linear-gradient(135deg, rgb(168 85 247 / 0.16) 0 6px, transparent 6px 14px)",
};

const TONE_CLASS: Record<Tone, string> = {
  open: "border-green-300 bg-green-50",
  soon: "border-purple-300 bg-purple-50/60",
  closed: "border-red-200 bg-red-50",
};

const TONE_BADGE: Record<Tone, string> = {
  open: "border-green-300 bg-green-100 text-green-800",
  soon: "border-purple-300 bg-purple-100 text-purple-800",
  closed: "border-red-200 bg-red-100 text-red-800",
};

function ToneLegend() {
  const items: { tone: Tone; text: string }[] = [
    { tone: "open", text: "Kayıt açık" },
    { tone: "soon", text: "Kayıt henüz açılmadı" },
    { tone: "closed", text: "Kayıt kapandı / yarış bitti" },
  ];
  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted-foreground">
      {items.map((i) => (
        <span key={i.tone} className="flex items-center gap-2">
          <span
            className={cn("inline-block size-4 rounded border", TONE_CLASS[i.tone])}
            style={i.tone === "soon" ? HATCH_STYLE : undefined}
          />
          {i.text}
        </span>
      ))}
    </div>
  );
}

function EventCard({ e, highlight, now }: { e: EventItem; highlight?: boolean; now: Date }) {
  const { tone, label } = eventTone(e, now);

  return (
    <Card
      id={`event-${e.id}`}
      className={cn(
        "flex scroll-mt-24 flex-col gap-3 p-4 transition-shadow sm:flex-row sm:items-center sm:justify-between",
        TONE_CLASS[tone],
        highlight && "ring-2 ring-primary ring-offset-2 ring-offset-background",
      )}
      style={tone === "soon" ? HATCH_STYLE : undefined}
    >
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold leading-snug">{e.name}</h3>
          {e.type && (
            <Badge variant="secondary" className="font-normal">
              {e.type}
            </Badge>
          )}
          <span
            className={cn(
              "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium",
              TONE_BADGE[tone],
            )}
          >
            {label}
          </span>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <CalendarDays className="size-4 shrink-0" />
            {formatDateRangeTR(e.start_date, e.end_date)}
          </span>
          {e.location && (
            <span className="flex items-center gap-1.5">
              <MapPin className="size-4 shrink-0" />
              {e.location}
            </span>
          )}
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
        <PdfLink href={e.bulletin_url} label="Bülten" />
        <PdfLink href={e.oncikis_url} label="Ön Çıkış" />
        <PdfLink href={e.kesincikis_url} label="Kesin Çıkış" />
        <EventMediaLinks event={e} />
        {eventPhase(e, now) !== "upcoming" && (
          // Yarış başladıysa/bittiyse: Sonuçlar sayfasında bu yarışın kartına git (vurgulanır)
          <Link
            to={`/sonuclar#event-${e.id}`}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            <Trophy /> Sonuçlar
          </Link>
        )}
        <Link
          to={`/yarismacilar?event=${e.id}`}
          className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
        >
          <Users /> Yarışmacılar
        </Link>
        {tone === "open" && (
          <Link to={`/yarisma-kayit?event=${e.id}`} className={cn(buttonVariants({ size: "sm" }))}>
            <ListChecks /> Kayıt
          </Link>
        )}
      </div>
    </Card>
  );
}

export default function YarismaBulteni() {
  const { data, isLoading, isError } = useEvents();
  const [q, setQ] = useState("");
  const location = useLocation();
  const now = useMemo(() => new Date(), [data]);

  // Takvim/anasayfadan #event-<id> ile gelince ilgili karta kaydır + vurgula
  const hashId = /^#event-(\d+)$/.exec(location.hash)?.[1] ?? null;
  const [highlightId, setHighlightId] = useState<string | null>(null);

  useEffect(() => {
    if (!hashId || !data) return;
    const el = document.getElementById(`event-${hashId}`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlightId(hashId);
    const t = window.setTimeout(() => setHighlightId(null), 2500);
    return () => window.clearTimeout(t);
  }, [hashId, data]);

  // Sezona göre grupla (yeni sezon üstte); grup içinde kayıt açık/devam eden
  // yarışlar en üstte, sonra yaklaşanlar tarihe yakınlık sırasıyla, en altta geçmişler.
  const groups = useMemo(() => {
    if (!data) return [];
    const needle = q.trim().toLocaleLowerCase("tr");
    const filtered = needle
      ? data.filter((e) =>
          [e.name, e.location, e.type ?? ""]
            .join(" ")
            .toLocaleLowerCase("tr")
            .includes(needle),
        )
      : data;

    return groupBySeason(filtered);
  }, [data, q]);

  return (
    <div>
      <PageHeader
        title="Yarışmalar"
        description="Yaklaşan ve geçmiş yarışlar, bülten ve kayıt."
      />

      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Yarış, yer veya tür ara…"
          className="pl-9"
        />
        </div>
        <ToneLegend />
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-xl" />
          ))}
        </div>
      ) : isError ? (
        <EmptyState title="Yarışlar yüklenemedi" />
      ) : groups.length === 0 ? (
        <EmptyState
          title={q ? "Sonuç bulunamadı" : "Henüz yarış eklenmemiş"}
          icon={CalendarDays}
        />
      ) : (
        <div className="space-y-8">
          {groups.map((g) => (
            <section key={g.key} className="space-y-4">
              <div className="flex items-center gap-3">
                <h2 className="text-lg font-bold">{g.label}</h2>
                <span className="text-sm text-muted-foreground">
                  {g.items.length} yarış
                </span>
                <div className="h-px flex-1 bg-border" />
              </div>
              <div className="space-y-3">
                {g.items.map((e) => (
                  <EventCard
                    key={e.id}
                    e={e}
                    now={now}
                    highlight={highlightId === String(e.id)}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

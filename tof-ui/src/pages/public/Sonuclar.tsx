import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  Medal,
  Search,
  Trophy,
  FileText,
  Clock,
  ListOrdered,
  Radio,
  CalendarDays,
  MapPin,
} from "lucide-react";
import { useEvents, type EventItem } from "@/api/events";
import {
  useResultProbes,
  resultFileUrl,
  LIVE_RESULTS_URL,
  type ResultProbe,
} from "@/api/results";
import { groupBySeason, isResultsCandidate } from "@/lib/season";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { buttonVariants } from "@/components/ui/button";
import { formatDateRangeTR } from "@/lib/format";
import { cn } from "@/lib/utils";
import { EventMediaLinks, hasEventMedia } from "@/components/events/EventMediaLinks";

function ResultLink({
  href,
  label,
  icon: Icon,
  variant = "outline",
}: {
  href: string;
  label: string;
  icon: typeof FileText;
  variant?: "default" | "secondary" | "outline";
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className={cn(buttonVariants({ variant, size: "sm" }))}
    >
      <Icon /> {label}
    </a>
  );
}

function EventCard({
  e,
  probe,
  highlight,
}: {
  e: EventItem;
  probe?: ResultProbe;
  highlight?: boolean;
}) {
  const key = e.folder_key;
  const has = {
    overall: !!key && !!probe?.overall,
    official: !!key && !!probe?.official,
    splits: !!key && !!probe?.splits,
  };
  const anyResult = has.overall || has.official || has.splits || !!e.has_scores;

  return (
    <Card
      id={`event-${e.id}`}
      className={cn(
        "flex scroll-mt-24 flex-col gap-3 p-4 transition-shadow sm:flex-row sm:items-center sm:justify-between",
        highlight && "ring-2 ring-primary ring-offset-2 ring-offset-background",
      )}
    >
      <div className="min-w-0 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold leading-snug">{e.name}</h3>
          {e.type && (
            <Badge variant="secondary" className="font-normal">
              {e.type}
            </Badge>
          )}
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

      <div className="flex shrink-0 flex-wrap gap-2">
        {anyResult ? (
          <>
            {e.has_scores && (
              <Link
                to={`/sonuclar/${e.id}`}
                className={cn(buttonVariants({ variant: "default", size: "sm" }))}
              >
                <Medal /> Puan Tablosu
              </Link>
            )}
            {has.overall && (
              <ResultLink
                href={resultFileUrl(key!, "overall")}
                label="Toplu Sonuçlar"
                icon={Trophy}
                variant="default"
              />
            )}
            {has.official && (
              <ResultLink
                href={resultFileUrl(key!, "official")}
                label="Genel"
                icon={ListOrdered}
                variant="secondary"
              />
            )}
            {has.splits && (
              <ResultLink
                href={resultFileUrl(key!, "splits")}
                label="Ara Zaman"
                icon={Clock}
              />
            )}
          </>
        ) : (
          !hasEventMedia(e) && (
            <span className="text-sm text-muted-foreground">
              Sonuç dosyası yok
            </span>
          )
        )}
        <EventMediaLinks event={e} />
      </div>
    </Card>
  );
}

export default function Sonuclar() {
  const { data, isLoading, isError } = useEvents();
  const [q, setQ] = useState("");
  const location = useLocation();

  // Yarışmalar sayfasındaki "Sonuçlar" düğmesinden #event-<id> ile gelince o karta kaydır + vurgula
  const hashId = /^#event-(\d+)$/.exec(location.hash)?.[1] ?? null;
  const [highlightId, setHighlightId] = useState<string | null>(null);

  const keys = useMemo(
    () =>
      (data ?? [])
        .filter((e) => isResultsCandidate(e))
        .map((e) => e.folder_key)
        .filter((k): k is string => !!k),
    [data],
  );
  const { data: probes } = useResultProbes(keys);

  // Yalnızca başlamış yarışlar (gelecektekinin sonucu olmaz). Sezona göre grupla (yeni sezon
  // üstte); grup içinde devam eden yarış üstte, sonra en yeni biten en üstte.
  const groups = useMemo(() => {
    if (!data) return [];
    const now = new Date();
    const started = data.filter((e) => isResultsCandidate(e, now));
    const needle = q.trim().toLocaleLowerCase("tr");
    const filtered = needle
      ? started.filter((e) =>
          [e.name, e.location, e.type ?? ""]
            .join(" ")
            .toLocaleLowerCase("tr")
            .includes(needle),
        )
      : started;

    return groupBySeason(filtered, now, "results");
  }, [data, q]);

  useEffect(() => {
    if (!hashId || groups.length === 0) return;
    const el = document.getElementById(`event-${hashId}`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    setHighlightId(hashId);
    const t = window.setTimeout(() => setHighlightId(null), 2500);
    return () => window.clearTimeout(t);
  }, [hashId, groups]);

  return (
    <div>
      <PageHeader
        title="Sonuçlar"
        description="Geçmiş yarışların resmi sonuçları, genel klasman ve ara zamanları."
        actions={
          <>
            <Link
              to="/sonuclar/sezon"
              className={cn(buttonVariants({ variant: "outline" }))}
            >
              <Medal /> Sezon Puan Tablosu
            </Link>
            <a
              href={LIVE_RESULTS_URL}
              target="_blank"
              rel="noreferrer"
              className={cn(buttonVariants({ variant: "default" }))}
            >
              <Radio /> Canlı Sonuçlar
            </a>
          </>
        }
      />

      <div className="relative mb-6 max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Yarış, yer veya tür ara…"
          className="pl-9"
        />
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-xl" />
          ))}
        </div>
      ) : isError ? (
        <EmptyState title="Sonuçlar yüklenemedi" />
      ) : groups.length === 0 ? (
        <EmptyState
          title={q ? "Sonuç bulunamadı" : "Henüz yarış eklenmemiş"}
          icon={Trophy}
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
                    probe={probes?.[e.folder_key ?? ""]}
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

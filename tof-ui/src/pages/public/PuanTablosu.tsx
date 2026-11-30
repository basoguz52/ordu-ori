import { useMemo, useState } from "react";
import { Link, useLocation, useParams, useSearchParams } from "react-router-dom";
import { ArrowLeft, Search, Trophy } from "lucide-react";
import { useEvent } from "@/api/events";
import {
  useEventScores,
  formatRaceTime,
  STATUS_LABEL,
  type ScoreCategory,
  type ScoreEntry,
  type StageResult,
} from "@/api/scores";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { buttonVariants } from "@/components/ui/button";
import { formatDateRangeTR } from "@/lib/format";
import { cn } from "@/lib/utils";
import { usePageTitle } from "@/lib/usePageTitle";
import { EventMediaLinks } from "@/components/events/EventMediaLinks";

/** "total" ya da gün numarası */
type View = "total" | number;

function rankCell(rank: number | null) {
  if (rank === null) return <span className="text-muted-foreground">–</span>;
  return (
    <span className={cn("font-semibold", rank <= 3 && "text-primary")}>
      {rank}
    </span>
  );
}

/** Bir günün satırları: önce sıralılar, sonra süresi olanlar (süreye göre), sonra diğer durumlar. */
function stageRows(entries: ScoreEntry[], stage: number) {
  const key = String(stage);
  const timeOf = (e: ScoreEntry) => {
    const r = e.results[key];
    return (r.status === "OK" || r.status === "TD") && r.time_sec !== null ? r.time_sec : null;
  };
  return entries
    .filter((e) => e.results[key])
    .sort((a, b) => {
      const ra = a.results[key];
      const rb = b.results[key];
      if (ra.position !== null && rb.position !== null) return ra.position - rb.position;
      if (ra.position !== null) return -1;
      if (rb.position !== null) return 1;
      const ta = timeOf(a);
      const tb = timeOf(b);
      if (ta !== null && tb !== null && ta !== tb) return ta - tb;
      if (ta !== null && tb === null) return -1;
      if (ta === null && tb !== null) return 1;
      return a.name.localeCompare(b.name, "tr");
    });
}

/** Süre hücresi: OK → süre; tasnif dışı → süre + etiket; diğer durumlar → etiket. */
function TimeCell({ r }: { r: StageResult }) {
  if (r.status === "OK") return <>{formatRaceTime(r.time_sec)}</>;
  if (r.status === "TD" && r.time_sec !== null) {
    return (
      <span className="inline-flex flex-col items-end leading-tight">
        <span>{formatRaceTime(r.time_sec)}</span>
        <span className="text-xs text-muted-foreground">{STATUS_LABEL.TD}</span>
      </span>
    );
  }
  return <span className="text-muted-foreground">{STATUS_LABEL[r.status]}</span>;
}

function StageTable({ category, stage }: { category: ScoreCategory; stage: number }) {
  const rows = stageRows(category.entries, stage);
  const key = String(stage);
  const scored = category.scored !== false;
  if (rows.length === 0) {
    return <p className="px-4 py-3 text-sm text-muted-foreground">Bu gün sonuç yok.</p>;
  }
  return (
    <table className="w-full text-sm">
      <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
        <tr>
          {scored && <th className="w-12 px-3 py-2 text-center">Sıra</th>}
          <th className="px-3 py-2">Sporcu</th>
          <th className="px-3 py-2 text-right">Süre</th>
          {scored && <th className="w-16 px-3 py-2 text-right">Puan</th>}
        </tr>
      </thead>
      <tbody>
        {rows.map((e, i) => {
          const r = e.results[key];
          return (
            <tr key={i} className="border-b last:border-0">
              {scored && <td className="px-3 py-2 text-center">{rankCell(r.position)}</td>}
              <td className="px-3 py-2">
                <p className="font-medium">{e.name}</p>
                <p className="text-xs text-muted-foreground">{e.club_name}</p>
              </td>
              <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums">
                <TimeCell r={r} />
              </td>
              {scored && (
                <td className="px-3 py-2 text-right font-semibold tabular-nums">
                  {r.status === "OK" ? r.points : <span className="text-muted-foreground">–</span>}
                </td>
              )}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function TotalTable({ category, stages }: { category: ScoreCategory; stages: number[] }) {
  const scored = category.scored !== false;
  return (
    <table className="w-full text-sm">
      <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
        <tr>
          {scored && <th className="w-12 px-3 py-2 text-center">Sıra</th>}
          <th className="px-3 py-2">Sporcu</th>
          {stages.map((s) => (
            <th key={s} className="w-14 px-2 py-2 text-right">
              {s}. Gün
            </th>
          ))}
          {scored && <th className="w-16 px-3 py-2 text-right">Toplam</th>}
        </tr>
      </thead>
      <tbody>
        {category.entries.map((e, i) => (
          <tr key={i} className="border-b last:border-0">
            {scored && <td className="px-3 py-2 text-center">{rankCell(e.rank)}</td>}
            <td className="px-3 py-2">
              <p className="font-medium">{e.name}</p>
              <p className="text-xs text-muted-foreground">{e.club_name}</p>
            </td>
            {stages.map((s) => {
              const r = e.results[String(s)];
              return (
                <td key={s} className="px-2 py-2 text-right tabular-nums text-muted-foreground">
                  {!r ? (
                    "–"
                  ) : !scored ? (
                    <TimeCell r={r} />
                  ) : r.status === "OK" ? (
                    r.points
                  ) : (
                    <span title={STATUS_LABEL[r.status]}>{r.status}</span>
                  )}
                </td>
              );
            })}
            {scored && (
              <td className="px-3 py-2 text-right font-semibold tabular-nums">{e.total}</td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function PuanTablosu() {
  const { id } = useParams();
  const { data: event } = useEvent(id);
  usePageTitle(event?.name ? `${event.name} — Puan Tablosu` : null);
  const { data, isLoading, isError } = useEventScores(id);

  // Sezon tablosundan gelinirse: ?gun=2&kategori=H21 ile o gün ve kategori açık başlar.
  const [params] = useSearchParams();
  const fromSeason = (useLocation().state as { from?: string } | null)?.from === "season";
  const gunParam = Number(params.get("gun"));
  const initialStage =
    data && Number.isInteger(gunParam) && data.stages.includes(gunParam) ? gunParam : null;
  const kategoriParam = params.get("kategori") ?? "";

  const multiDay = (data?.stages.length ?? 0) > 1;
  const [view, setView] = useState<View | null>(null);
  const activeView: View =
    view ?? initialStage ?? (multiDay ? "total" : (data?.stages[0] ?? 1));
  const [pickedCategory, setCategory] = useState<string | null>(null);
  const category =
    pickedCategory ??
    (data?.categories.some((c) => c.code === kategoriParam) ? kategoriParam : "");
  const [q, setQ] = useState("");

  const categories = useMemo(() => {
    if (!data) return [];
    const needle = q.trim().toLocaleLowerCase("tr");
    return data.categories
      .filter((c) => !category || c.code === category)
      .map((c) => ({
        ...c,
        entries: needle
          ? c.entries.filter(
              (e) =>
                e.name.toLocaleLowerCase("tr").includes(needle) ||
                (e.club_name ?? "").toLocaleLowerCase("tr").includes(needle),
            )
          : c.entries,
      }))
      .filter((c) => c.entries.length > 0);
  }, [data, category, q]);

  const views: { value: View; label: string }[] = [
    ...(multiDay ? [{ value: "total" as View, label: "Toplam" }] : []),
    ...(data?.stages ?? []).map((s) => ({
      value: s as View,
      label: multiDay ? `${s}. Gün` : "Sonuç",
    })),
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={event?.name ?? "Puan Tablosu"}
        description={
          event
            ? `${formatDateRangeTR(event.start_date, event.end_date)} · Ferdi puan = birincinin süresi × 1000 / sporcunun süresi`
            : undefined
        }
        actions={
          <div className="flex flex-wrap gap-2">
            {event && <EventMediaLinks event={event} size="default" />}
            {fromSeason ? (
              <Link to="/sonuclar/sezon" className={cn(buttonVariants({ variant: "outline" }))}>
                <ArrowLeft /> Sezon Tablosu
              </Link>
            ) : (
              <Link to="/sonuclar" className={cn(buttonVariants({ variant: "outline" }))}>
                <ArrowLeft /> Sonuçlar
              </Link>
            )}
          </div>
        }
      />

      {isLoading ? (
        <Skeleton className="h-96 rounded-xl" />
      ) : isError || !data ? (
        <EmptyState title="Puan tablosu yüklenemedi" />
      ) : data.categories.length === 0 ? (
        <EmptyState
          icon={Trophy}
          title="Henüz puanlı sonuç yok"
          description="Bu yarışın sonuçları içe aktarıldığında burada görünecek."
        />
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            {views.length > 1 && (
              <div className="flex flex-wrap gap-1 rounded-lg bg-muted p-1">
                {views.map((v) => (
                  <button
                    key={String(v.value)}
                    type="button"
                    onClick={() => setView(v.value)}
                    className={cn(
                      "rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
                      activeView === v.value
                        ? "bg-background shadow-sm"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            )}
            <NativeSelect
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="sm:w-48"
            >
              <option value="">Tüm kategoriler</option>
              {data.categories.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </NativeSelect>
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Sporcu veya kulüp ara"
                className="pl-9"
              />
            </div>
          </div>

          {categories.length === 0 ? (
            <EmptyState title="Eşleşen sporcu yok" />
          ) : (
            <div className="space-y-4">
              {categories.map((c) => (
                <Card key={c.code} className="overflow-hidden">
                  <div className="flex items-baseline justify-between gap-3 border-b px-4 py-3">
                    <h2 className="font-semibold">{c.name}</h2>
                    <span className="text-xs text-muted-foreground">
                      {c.scored === false ? "Puana dahil değil" : c.code}
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    {activeView === "total" ? (
                      <TotalTable category={c} stages={data.stages} />
                    ) : (
                      <StageTable category={c} stage={activeView} />
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

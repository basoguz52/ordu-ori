import { useState, useEffect } from "react";
import { api, type Race } from "./api";
import { useFilters } from "./Reports";

const labels: Record<string, string> = {
  bulletin: "Yarışma bülteni",
  preliminary_start: "Ön çıkış listesi",
  start: "Kesin çıkış listesi",
  live: "Canlı sonuçlar",
  official: "Kesin sonuçlar",
  official_pdf: "Sonuç belgesi",
};
const path = (id: string | number, kind: string) =>
  "events/" + id + "/publications/" + kind;
const results = (kind: string) => kind === "live" || kind === "official";
export function Links({ race }: { race: Race }) {
  return (
    <div className="flex flex-wrap gap-4">
      {Object.keys(labels)
        .filter((k) => race.publications?.[k])
        .map((k) => (
          <a
            key={k}
            className="link"
            href={
              results(k)
                ? "#" + k + "/" + race.id
                : "/api/school/" + path(race.id, k)
            }
          >
            {labels[k]}
            {!results(k) && " · PDF"}
          </a>
        ))}
    </div>
  );
}

type Result = {
  first_name: string;
  last_name: string;
  category: string;
  school: string;
  status: string;
  seconds: number | null;
  gap: number | null;
  position: number | null;
};
type List = { entries: Result[]; updated: string; name: string };
const clock = (s: number) =>
  Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
const statuses: Record<string, string> = {
  DNS: "Çıkmadı",
  DNF: "Terk",
  MP: "Eksik hedef",
  DSQ: "Diskalifiye",
  TD: "Tasnif dışı",
  OT: "Süre aşımı",
};
export function Board({ id, kind }: { id: string; kind: string }) {
  const [data, set] = useState<List>();
  const [error, warn] = useState("");
  const [tick, refresh] = useState(0);
  useEffect(() => {
    let active = true;
    api<List>(path(id, kind))
      .then((r) => {
        if (active) {
          set(r);
          warn("");
        }
      })
      .catch((e) => {
        if (active) {
          if (e.status === 404) set(undefined);
          warn(e.message);
        }
      });
    const timer =
      kind === "live"
        ? window.setTimeout(() => refresh((n) => n + 1), 30000)
        : undefined;
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [id, kind, tick]);
  const { matches, controls } = useFilters(
    data?.entries ?? [],
    (r) => r.school,
    (r) => r.category,
  );
  return (
    <section className="card report">
      <a className="link" href="#yarismalar">
        ← Yarışmalar
      </a>
      <h2>{labels[kind]}</h2>
      <h3>{data?.name}</h3>
      <div className="flex gap-3 items-center flex-wrap">
        {data && <small>Son güncelleme · {data.updated}</small>}
        <button className="link" onClick={() => refresh((n) => n + 1)}>
          Yenile
        </button>
        {kind === "live" && <small>30 saniyede bir yenilenir</small>}
      </div>
      {error && <p role="alert">{error}</p>}
      {!data && !error && <p>Yükleniyor…</p>}
      {data && (
        <>
          {controls}
          <p>{matches.length} sporcu</p>
          {matches.map((r, i) => (
            <div key={i}>
              {matches[i - 1]?.category !== r.category && (
                <h3 className="mt-5">{r.category}</h3>
              )}
              <div className="runner">
                <strong>
                  {r.position && r.position + ". "}
                  {r.first_name} {r.last_name}
                </strong>
                <span>{r.school}</span>
                <b className="tabular-nums">
                  {r.seconds === null ? statuses[r.status] : clock(r.seconds)}{" "}
                  {r.gap ? " (+" + clock(r.gap) + ")" : ""}
                </b>
              </div>
            </div>
          ))}
        </>
      )}
    </section>
  );
}
type Item = {
  id: number;
  title: string;
  body: string;
  published_at: string | null;
  event_id: number | null;
};
export function Publishing() {
  const [events, setEvents] = useState<Race[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [editing, edit] = useState<Item>();
  const [id, choose] = useState("");
  const [kind, select] = useState("bulletin");
  const [error, warn] = useState("");
  const [busy, lock] = useState(false);
  const [notice, notify] = useState("");
  const race = events.find((r) => String(r.id) === id);
  async function load() {
    const [panel, news] = await Promise.all([
      api<{ events: Race[] }>("panel"),
      api<Item[]>("admin/news"),
    ]);
    setEvents(panel.events);
    setItems(news);
  }
  useEffect(() => {
    load().catch((e) => warn(e.message));
  }, []);
  async function save(url: string, body: object, form?: HTMLFormElement) {
    warn("");
    notify("");
    lock(true);
    try {
      await api("admin/" + url, body);
      form?.reset();
      if (url === "news") edit(undefined);
      await load();
      notify("Değişiklik kaydedildi.");
    } catch (e) {
      warn((e as Error).message);
    } finally {
      lock(false);
    }
  }
  const options = events.map((r) => (
    <option key={r.id} value={r.id}>
      {r.name} · {r.starts_at.slice(0, 10)}
    </option>
  ));
  return (
    <section className="report">
      <fieldset disabled={busy}>
        <h2>Yarışma yayınları</h2>
        <label>
          Yayın için yarışma
          <select
            value={id}
            onChange={(e) => {
              choose(e.target.value);
              notify("");
              warn("");
            }}
          >
            <option value="">Yarışma seçin</option>
            {options}
          </select>
        </label>
        {race && (
          <>
            <Links race={race} />
            <form
              key={id + kind}
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.currentTarget;
                save(path(id, kind), new FormData(form), form);
              }}
            >
              <label>
                Yayın türü
                <select
                  value={kind}
                  onChange={(e) => {
                    select(e.target.value);
                    notify("");
                    warn("");
                  }}
                >
                  {Object.entries(labels).map(([k, label]) => (
                    <option key={k} value={k}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {results(kind) ? "OE2010 HTML veya CSV" : "PDF"} · En fazla 2 MB
                <input
                  required
                  type="file"
                  name="file"
                  accept={results(kind) ? ".htm,.html,.csv" : ".pdf"}
                />
              </label>
              {!results(kind) && (
                <label className="tick wide">
                  <input required type="checkbox" name="reviewed" value="yes" />
                  PDF’yi kontrol ettim. Herkese açık paylaşıma uygun ve özel
                  bilgiler içermiyor.
                </label>
              )}
              <p className="wide">
                Yayımlanmış yarışmada dosya hemen görünür ve önceki sürümün
                yerini alır.
              </p>
              <button className="btn">Dosyayı yayımla</button>
              {race.publications?.[kind] && (
                <button
                  type="button"
                  className="btn secondary"
                  onClick={() =>
                    confirm(labels[kind] + " kaldırılsın mı?") &&
                    save(path(id, kind), { remove: true })
                  }
                >
                  Yayından kaldır
                </button>
              )}
            </form>
            {kind === "live" && (
              <div className="my-4">
                <p>OE2010 FTP yolu · {id}/live.html</p>
                <p>
                  Elle yükleme otomatik aktarımı durdurur. FTP’yi durdurmak son
                  listeyi korur.
                </p>
                <button
                  className="btn secondary"
                  onClick={() =>
                    save(path(id, "ftp"), { enabled: !race.ftp_enabled })
                  }
                >
                  {race.ftp_enabled
                    ? "FTP aktarımını durdur"
                    : "FTP aktarımını aç"}
                </button>
              </div>
            )}
          </>
        )}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <p role="status">{notice}</p>
        <h2>Duyurular</h2>
        <form
          key={editing?.id ?? "new"}
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const f = new FormData(form);
            save(
              "news",
              {
                ...Object.fromEntries(f),
                id: editing?.id,
                published: f.has("published"),
              },
              form,
            );
          }}
        >
          <label>
            Duyuru başlığı
            <input
              name="title"
              required
              maxLength={180}
              defaultValue={editing?.title}
            />
          </label>
          <label>
            İlgili yarışma
            <select name="event_id" defaultValue={editing?.event_id ?? ""}>
              <option value="">Genel duyuru</option>
              {options}
            </select>
          </label>
          <label className="wide">
            Duyuru metni
            <textarea
              required
              name="body"
              maxLength={8000}
              defaultValue={editing?.body}
            />
          </label>
          <label className="tick">
            <input
              type="checkbox"
              name="published"
              defaultChecked={!!editing?.published_at}
            />
            Duyuruyu yayımla
          </label>
          <button className="btn">Duyuruyu kaydet</button>
          {editing && (
            <button type="button" onClick={() => edit(undefined)}>
              Vazgeç
            </button>
          )}
        </form>
        {items.map((item) => (
          <div key={item.id} className="application">
            <b>{item.title}</b>
            <span>{item.published_at ?? "Taslak"}</span>
            <button className="link" onClick={() => edit(item)}>
              Düzenle
            </button>
            <button
              className="link"
              onClick={() =>
                confirm("Duyuru silinsin mi?") &&
                save("news", { id: item.id, remove: true })
              }
            >
              Sil
            </button>
          </div>
        ))}
      </fieldset>
    </section>
  );
}

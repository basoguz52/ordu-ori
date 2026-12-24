import { useEffect, useState } from "react";
import { api, type Race } from "./api";

type Person = { first_name: string; last_name: string };
type PublicRow = Person & { school: string; category: string };
type Entry = Person & {
  id: number;
  club_name: string;
  club_id: number;
  club_code: string;
  cat_name: string;
  cat_id: number;
  birth_year: number;
  gender: string;
  si_chip_no: number | null;
  rental: number;
};
type Report = {
  entries: Entry[];
  contacts: {
    club_id: number;
    school: string;
    full_name: string;
    phone_number: string | null;
    email: string;
  }[];
};
const fullName = (r: Person) => r.first_name + " " + r.last_name;
const endpoint = (id: number) => "admin/events/" + id + "/";

function useData<T>(path: string) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    api<T>(path)
      .then((value) => {
        if (active) setData(value);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [path]);
  return { data, setData, error, setError };
}

export function useFilters<T extends Person>(
  rows: T[],
  school: (r: T) => string,
  category: (r: T) => string,
) {
  const [query, search] = useState("");
  const [schoolName, setSchool] = useState("");
  const [cat, setCat] = useState("");
  const matches = rows.filter(
    (r) =>
      (!schoolName || schoolName === school(r)) &&
      (!cat || cat === category(r)) &&
      fullName(r)
        .toLocaleLowerCase("tr")
        .includes(query.trim().toLocaleLowerCase("tr")),
  );
  const options = (key: (r: T) => string) =>
    Array.from(new Set(rows.map(key)))
      .sort((a, b) => a.localeCompare(b, "tr"))
      .map((x) => <option key={x}>{x}</option>);
  return {
    matches,
    controls: (
      <div className="report-controls no-print">
        <label>
          Sporcu ara
          <input
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
            placeholder="Ad soyad"
          />
        </label>
        <label>
          Okul
          <select
            value={schoolName}
            onChange={(e) => setSchool(e.target.value)}
          >
            <option value="">Tüm okullar</option>
            {options(school)}
          </select>
        </label>
        <label>
          Kategori
          <select value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="">Tüm kategoriler</option>
            {options(category)}
          </select>
        </label>
      </div>
    ),
  };
}

export function Participants({ id }: { id: string }) {
  const { data, error } = useData<{ name: string; entries: PublicRow[] }>(
    "events/" + id + "/participants",
  );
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
      <h2>Kayıtlı sporcular</h2>
      {!data ? (
        <p>{error || "Yükleniyor…"}</p>
      ) : (
        <>
          <h3>{data.name}</h3>
          {controls}
          <p aria-live="polite">
            {matches.length} sporcu ·{" "}
            {new Set(matches.map((r) => r.school)).size} okul ·{" "}
            {new Set(matches.map((r) => r.category)).size} kategori
          </p>
          {matches.map((r, i) => (
            <div className="runner" key={i}>
              <strong>{fullName(r)}</strong>
              <span>{r.school}</span>
              <span>{r.category}</span>
            </div>
          ))}
        </>
      )}
    </section>
  );
}

export function Reports() {
  const { data, error } = useData<{ events: Race[] }>("panel");
  const [id, choose] = useState("");
  const race = data?.events.find((r) => String(r.id) === id);
  return (
    <section className="report">
      <label className="no-print">
        Rapor için yarışma
        <select value={id} onChange={(e) => choose(e.target.value)}>
          <option value="">Yarışma seçin</option>
          {data?.events.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} · {r.starts_at.slice(0, 10)}
            </option>
          ))}
        </select>
      </label>
      {error && <p role="alert">{error}</p>}
      {race && <RaceReport key={id} race={race} />}
    </section>
  );
}

function RaceReport({ race }: { race: Race }) {
  const base = endpoint(race.id);
  const { data, setData, error, setError } = useData<Report>(base + "report");
  const [mode, filter] = useState("");
  const [edits, edit] = useState<Record<number, string>>({});
  const [busy, lock] = useState(false);
  const [message, notify] = useState("");
  const rows = data?.entries ?? [];
  const { matches, controls } = useFilters(
    rows,
    (r) => r.club_name + " · " + r.club_code,
    (r) => r.cat_name,
  );
  const visible = matches.filter((r) =>
    mode === "missing" ? !r.si_chip_no : mode === "rental" ? r.rental : true,
  );
  const schools = new Set(visible.map((r) => r.club_id));
  const contacts = data?.contacts.filter((c) => schools.has(c.club_id)) ?? [];
  const changes = rows
    .filter((r) => r.id in edits && edits[r.id] !== String(r.si_chip_no ?? ""))
    .map((r) => ({
      id: r.id,
      previous: r.si_chip_no,
      si_chip_no: edits[r.id] || null,
    }));
  const dirty = changes.length > 0;
  async function save() {
    lock(true);
    setError("");
    notify("");
    try {
      setData(await api<Report>(base + "si", { changes }, "PUT"));
      edit({});
      notify(changes.length + " SI kaydı güncellendi.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      lock(false);
    }
  }
  async function excel(teachers: boolean) {
    try {
      const { default: write } = await import("write-excel-file/browser");
      const header = teachers
        ? ["Okul", "Öğretmen", "Telefon", "E-posta"]
        : [
            "Ad",
            "Soyad",
            "Okul",
            "İlçe",
            "Kategori",
            "Doğum yılı",
            "Cinsiyet",
            "SI",
            "Kiralık",
          ];
      const values = teachers
        ? contacts.map((c) => [c.school, c.full_name, c.phone_number, c.email])
        : visible.map((r) => [
            r.first_name,
            r.last_name,
            r.club_name,
            r.club_code,
            r.cat_name,
            r.birth_year,
            r.gender,
            r.si_chip_no,
            r.rental ? "Evet" : "Hayır",
          ]);
      await write(
        [
          header.map((value) => ({ value, fontWeight: "bold" as const })),
          ...values,
        ],
        { columns: header.map(() => ({ width: 26 })) },
      ).toFile((teachers ? "ogretmenler-" : "sporcular-") + race.id + ".xlsx");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <>
      <h2>{race.name}</h2>
      <p>
        {race.location} · {race.starts_at.slice(0, 16)}
      </p>
      {error && (
        <p className="error no-print" role="alert">
          {error}
        </p>
      )}
      {!data ? (
        !error && <p>Yükleniyor…</p>
      ) : (
        <>
          {controls}
          <div className="switcher no-print">
            {[
              ["", "Tümü"],
              ["missing", "Eksik SI"],
              ["rental", "Kiralık SI"],
            ].map(([v, label]) => (
              <button
                key={v}
                aria-pressed={mode === v}
                onClick={() => filter(v)}
              >
                {label}
              </button>
            ))}
          </div>
          <p>
            {visible.length} sporcu · {schools.size} okul
            <span className="no-print">
              {" "}
              · {visible.filter((r) => !r.si_chip_no).length} eksik SI
            </span>
          </p>
          <div className="no-print">
            <div className="flex flex-wrap gap-2 my-4">
              <button className="btn" disabled={!dirty || busy} onClick={save}>
                SI kaydet ({changes.length})
              </button>
              {dirty ? (
                <button
                  className="btn secondary"
                  disabled={busy}
                  onClick={() => {
                    edit({});
                    setError("");
                  }}
                >
                  Vazgeç
                </button>
              ) : (
                <>
                  <button
                    disabled={!visible.length}
                    className="btn secondary"
                    onClick={() => excel(false)}
                  >
                    Sporcular Excel
                  </button>
                  <button
                    disabled={!contacts.length}
                    className="btn secondary"
                    onClick={() => excel(true)}
                  >
                    Öğretmenler Excel
                  </button>
                  <button
                    disabled={!visible.length}
                    className="btn secondary"
                    onClick={() => window.print()}
                  >
                    Yoklama / PDF
                  </button>
                  {!!rows.length && (
                    <a
                      className="btn secondary"
                      href={"/api/school/" + base + "oe2010"}
                    >
                      OE2010 · Tüm kayıtlar
                    </a>
                  )}
                </>
              )}
            </div>
            <p>
              {dirty
                ? "Filtre dışındaki değişiklikler de kaydedilir. Çıktı almak için önce kaydedin."
                : "Excel ve yoklama seçili filtreleri kullanır. SI değişiklikleri yalnızca bu yarışmada geçerlidir."}
            </p>
            <p role="status">{message}</p>
            {visible.map((r) => (
              <div key={r.id} className="runner admin-row">
                <strong>{fullName(r)}</strong>
                <span>
                  {r.club_name} · {r.club_code}
                </span>
                <span>{r.cat_name}</span>
                <label>
                  {r.rental ? "Kiralık SI" : "SI"}
                  <input
                    aria-label={"SI " + fullName(r)}
                    disabled={busy}
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="Eksik"
                    value={edits[r.id] ?? r.si_chip_no ?? ""}
                    onChange={(e) => {
                      notify("");
                      edit({ ...edits, [r.id]: e.target.value.trim() });
                    }}
                  />
                </label>
              </div>
            ))}
          </div>
          <table className="attendance">
            <caption>Yoklama listesi</caption>
            <thead>
              <tr>
                <th>Ad soyad</th>
                <th>Okul</th>
                <th>Kategori</th>
                <th>İmza</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => (
                <tr key={r.id}>
                  <td>{fullName(r)}</td>
                  <td>{r.club_name}</td>
                  <td>{r.cat_name}</td>
                  <td />
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </>
  );
}

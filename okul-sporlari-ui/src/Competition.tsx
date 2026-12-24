import { Links } from "./Publishing";
import { useEffect, useState, type FormEvent } from "react";
import {
  CalendarDays,
  MapPin,
  Pencil,
  Plus,
  Printer,
  Trash2,
  UsersRound,
  Flag,
} from "lucide-react";
import { api, type Directory, type Race } from "./api";

type Named = { id: number; name: string };
type Cat = Named & {
  code: string;
  gender: string;
  season_id: number;
  born_from: string;
  born_until: string;
  active: number;
};
type Limit = { category_id: number; school_limit: number | null };
type Event = Race & {
  categories: Limit[];
  season_id: number;
  published: number;
  registration_start_at: string;
};
type Person = {
  id: number;
  first_name: string;
  last_name: string;
  license_no: string;
  birth_date: string;
  gender: string;
  category_id: number;
  si_chip_no: number | null;
};
type Entry = Person & { event_id: number; athlete_id: number };
type Data = {
  events: Event[];
  seasons: Named[];
  categories: Cat[];
  athletes: Person[];
  entries: Entry[];
};
type Save = (path: string, body: object, method?: string) => Promise<boolean>;
const full = (a: Person) => a.first_name + " " + a.last_name;
const stamp = (s?: string) => s?.slice(0, 16).replace(" ", "T");
const date = (s: string) =>
  s.slice(0, 10).split("-").reverse().join(".") + " " + s.slice(11, 16);
const formData = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<
    string,
    string
  >;
};
function Gender({
  value,
  change,
}: {
  value?: string;
  change?: (s: string) => void;
}) {
  return (
    <label>
      Cinsiyet
      <select
        name="gender"
        required
        defaultValue={value || ""}
        onChange={(e) => change?.(e.target.value)}
      >
        <option value="">Seçin</option>
        <option value="F">Kız</option>
        <option value="M">Erkek</option>
      </select>
    </label>
  );
}

function Setup({ data, save }: { data: Data; save: Save }) {
  const [season, setSeason] = useState(data.seasons[0]?.id || 0);
  const [editCat, setCat] = useState<Cat>();
  const [editEvent, setEvent] = useState<Event>();
  const cats = data.categories.filter((c) => c.season_id === season);
  const events = data.events.filter((e) => e.season_id === season);
  const [view, setView] = useState("categories");
  const [revision, reset] = useState(0);
  async function addSeason(e: FormEvent<HTMLFormElement>) {
    const form = e.currentTarget;
    if (await save("admin/config/seasons", formData(e))) form.reset();
  }
  async function category(e: FormEvent<HTMLFormElement>) {
    const f = formData(e);
    if (
      await save("admin/config/categories", {
        ...f,
        id: editCat?.id,
        season_id: season,
        active: !!f.active,
      })
    ) {
      setCat(undefined);
      reset(revision + 1);
    }
  }
  async function event(e: FormEvent<HTMLFormElement>) {
    const f = formData(e);
    const categories = cats
      .filter((c) => f["include" + c.id])
      .map((c) => ({ category_id: c.id, school_limit: f["limit" + c.id] }));
    if (
      await save("admin/config/events", {
        ...f,
        id: editEvent?.id,
        season_id: season,
        published: !!f.published,
        participants_public: !!f.participants_public,
        categories,
      })
    ) {
      setEvent(undefined);
      reset(revision + 1);
    }
  }
  return (
    <>
      <h2>Eğitim öğretim yılı</h2>
      <form onSubmit={addSeason}>
        <label>
          Yeni yıl
          <input name="name" placeholder="2026–2027" maxLength={60} required />
        </label>
        <label>
          Kategori kopyala
          <select name="copy_from">
            <option value="">Boş yıl oluştur</option>
            {data.seasons
              .filter((s) => data.categories.some((c) => c.season_id === s.id))
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
          </select>
        </label>
        <p>
          Kopyalanan kategoriler pasif başlar. Doğum tarihlerini kontrol edip
          etkinleştirin.
        </p>
        <button className="btn secondary self-end">Yıl ekle</button>
      </form>
      <label>
        Çalışılacak yıl
        <select
          value={season}
          onChange={(e) => {
            setSeason(Number(e.target.value));
            setCat(undefined);
            setEvent(undefined);
          }}
        >
          <option value="0">Yıl seçin</option>
          {data.seasons.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      {!!season && (
        <div key={season}>
          <div className="switcher">
            <button
              aria-pressed={view === "categories"}
              onClick={() => setView("categories")}
            >
              Kategoriler
            </button>
            <button
              aria-pressed={view === "events"}
              onClick={() => setView("events")}
            >
              Yarışmalar
            </button>
          </div>
          {view === "categories" ? (
            <>
              {cats.map((c) => (
                <div className="application" key={c.id}>
                  <div>
                    <b>
                      {c.name} · {c.code}
                    </b>
                    <p>
                      {c.gender === "F" ? "Kız" : "Erkek"} · {date(c.born_from)}{" "}
                      – {date(c.born_until)} {!c.active && " · Pasif"}
                    </p>
                  </div>
                  <button className="link" onClick={() => setCat(c)}>
                    Düzenle
                  </button>
                </div>
              ))}
              <h2>{editCat ? "Kategori düzenle" : "Kategori ekle"}</h2>
              <form
                key={"cat" + revision + ":" + editCat?.id}
                onSubmit={category}
              >
                <label>
                  Kategori adı
                  <input
                    required
                    name="name"
                    maxLength={100}
                    defaultValue={editCat?.name}
                  />
                </label>
                <label>
                  Kısa kod
                  <input
                    required
                    name="code"
                    maxLength={24}
                    defaultValue={editCat?.code}
                  />
                </label>
                <label>
                  En erken doğum tarihi
                  <input
                    type="date"
                    name="born_from"
                    required
                    defaultValue={editCat?.born_from}
                  />
                </label>
                <label>
                  En geç doğum tarihi
                  <input
                    type="date"
                    name="born_until"
                    required
                    defaultValue={editCat?.born_until}
                  />
                </label>
                <Gender value={editCat?.gender} />
                <label className="tick">
                  <input
                    type="checkbox"
                    name="active"
                    defaultChecked={!editCat || !!editCat.active}
                  />
                  Aktif kategori
                </label>
                <button className="btn">Kategoriyi kaydet</button>
                {editCat && (
                  <button type="button" onClick={() => setCat(undefined)}>
                    İptal
                  </button>
                )}
              </form>
            </>
          ) : (
            <>
              {events.map((r) => (
                <div className="application" key={r.id}>
                  <div>
                    <b>{r.name}</b>
                    <p>
                      {date(r.starts_at)} · {r.published ? "Yayında" : "Taslak"}
                    </p>
                  </div>
                  <button className="link" onClick={() => setEvent(r)}>
                    Düzenle
                  </button>
                </div>
              ))}
              <h2>{editEvent ? "Yarışmayı düzenle" : "Yeni yarışma"}</h2>
              {!cats.length ? (
                <p>Önce bu yıl için kategori ekleyin.</p>
              ) : (
                <form
                  key={"event" + revision + ":" + editEvent?.id}
                  onSubmit={event}
                >
                  <label>
                    Yarışma adı
                    <input
                      name="name"
                      required
                      maxLength={180}
                      defaultValue={editEvent?.name}
                    />
                  </label>
                  <label>
                    Yarışma günü ve saati
                    <input
                      name="starts_at"
                      type="datetime-local"
                      required
                      defaultValue={stamp(editEvent?.starts_at)}
                    />
                  </label>
                  <label>
                    Yarışma yeri
                    <input
                      name="location"
                      required
                      maxLength={200}
                      defaultValue={editEvent?.location}
                    />
                  </label>
                  <label>
                    Konum bağlantısı
                    <input
                      name="maps_url"
                      type="url"
                      placeholder="https://"
                      defaultValue={editEvent?.maps_url || ""}
                    />
                  </label>
                  <label className="wide">
                    Açıklama
                    <textarea
                      name="description"
                      maxLength={8000}
                      defaultValue={editEvent?.description || ""}
                    />
                  </label>
                  <label>
                    Kayıt başlangıcı
                    <input
                      type="datetime-local"
                      required
                      name="registration_start_at"
                      defaultValue={stamp(editEvent?.registration_start_at)}
                    />
                  </label>
                  <label>
                    Kayıt bitişi
                    <input
                      type="datetime-local"
                      required
                      name="registration_end_at"
                      defaultValue={stamp(editEvent?.registration_end_at)}
                    />
                  </label>
                  <label>
                    Kayıt durumu
                    <select
                      name="registration_mode"
                      defaultValue={editEvent?.registration_mode || "auto"}
                    >
                      <option value="auto">Tarihe göre otomatik</option>
                      <option value="open">Açık</option>
                      <option value="closed">Kapalı</option>
                    </select>
                  </label>
                  <label className="tick">
                    <input
                      type="checkbox"
                      name="published"
                      defaultChecked={!!editEvent?.published}
                    />
                    Yayımla
                  </label>
                  <label className="tick wide">
                    <input
                      type="checkbox"
                      name="participants_public"
                      defaultChecked={!!editEvent?.participants_public}
                    />
                    Kayıtlı sporcuların ad soyad, okul ve kategorisini herkese
                    göster
                  </label>
                  <b className="wide">Kategoriler ve okul başına kontenjan</b>
                  <p className="wide">
                    Saatler Türkiye saatidir. Sınır yoksa kontenjanı boş
                    bırakın.
                  </p>
                  {cats.map((c) => {
                    const link = editEvent?.categories.find(
                      (l) => l.category_id === c.id,
                    );
                    return (
                      <div className="wide quota" key={c.id}>
                        <label className="tick">
                          <input
                            type="checkbox"
                            name={"include" + c.id}
                            defaultChecked={!!link}
                          />
                          {c.name} {!c.active && "(Pasif)"}
                        </label>
                        <input
                          aria-label={c.name + " kontenjan"}
                          type="number"
                          min="1"
                          max="65535"
                          placeholder="Sınırsız"
                          name={"limit" + c.id}
                          defaultValue={link?.school_limit ?? ""}
                        />
                      </div>
                    );
                  })}
                  <button className="btn">Yarışmayı kaydet</button>
                  {editEvent && (
                    <button type="button" onClick={() => setEvent(undefined)}>
                      İptal
                    </button>
                  )}
                </form>
              )}
            </>
          )}
        </div>
      )}
    </>
  );
}

function PersonForm({
  person,
  cats,
  seasons,
  save,
  cancel,
}: {
  person?: Person;
  cats: Cat[];
  seasons: Named[];
  save: Save;
  cancel: () => void;
}) {
  const [gender, setGender] = useState(person?.gender || "");
  const [birth, setBirth] = useState(person?.birth_date || "");
  const eligible = cats.filter(
    (c) =>
      c.active &&
      c.gender === gender &&
      c.born_from <= birth &&
      birth <= c.born_until,
  );
  async function submit(e: FormEvent<HTMLFormElement>) {
    const body = formData(e);
    if (
      await save(
        person ? "athletes/" + person.id : "athletes",
        body,
        person ? "PUT" : "POST",
      )
    )
      cancel();
  }
  return (
    <form className="editor" onSubmit={submit}>
      <strong className="wide">
        {person ? "Sporcu düzenle" : "Yeni sporcu"}
      </strong>
      <label>
        Ad
        <input
          autoFocus
          required
          name="first_name"
          maxLength={100}
          defaultValue={person?.first_name}
        />
      </label>
      <label>
        Soyad
        <input
          required
          name="last_name"
          maxLength={100}
          defaultValue={person?.last_name}
        />
      </label>
      <Gender value={gender} change={setGender} />
      <label>
        Doğum tarihi
        <input
          type="date"
          required
          name="birth_date"
          value={birth}
          onChange={(e) => setBirth(e.target.value)}
        />
      </label>
      <label className="wide">
        Kategori
        <select
          name="category_id"
          required
          key={gender + birth}
          defaultValue={person?.category_id || ""}
        >
          <option value="">
            {!gender || !birth
              ? "Önce cinsiyet ve doğum tarihi seçin"
              : eligible.length
                ? "Kategori seçin"
                : "Uygun kategori bulunamadı"}
          </option>
          {eligible.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} · {seasons.find((s) => s.id === c.season_id)?.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Lisans numarası
        <input
          name="license_no"
          required
          maxLength={64}
          defaultValue={person?.license_no}
        />
      </label>
      <label>
        SI numarası (isteğe bağlı)
        <input
          type="number"
          min="1"
          max="4294967295"
          name="si_chip_no"
          defaultValue={person?.si_chip_no ?? ""}
        />
      </label>
      {person && (
        <p className="wide">
          Önceden yapılmış yarışma kayıtları değişmez. Açık yarışmada
          güncellemek için sporcuyu çıkarıp yeniden ekleyin.
        </p>
      )}
      <button className="btn">Kaydet</button>
      <button type="button" onClick={cancel}>
        İptal
      </button>
    </form>
  );
}

function Roster({
  data,
  save,
  admin,
  schoolName,
}: {
  data: Data;
  save: Save;
  admin: boolean;
  schoolName: string;
}) {
  const [editing, edit] = useState<Person | null>();
  const [query, search] = useState("");
  const [filter, setFilter] = useState("");
  const [eventId, selectEvent] = useState(0);
  const [selected, select] = useState<number[]>([]);
  const [tab, setTab] = useState("race");
  const race = data.events.find((r) => r.id === eventId) ?? data.events[0];
  const entries = data.entries.filter((r) => r.event_id === race?.id);
  const changeable = race && (admin || race.registration_open);
  const category = (a: Person) =>
    data.categories.find((c) => c.id === a.category_id)?.name;
  const pool = tab === "pool";
  const visible = data.athletes.filter(
    (a) =>
      (!filter || a.category_id === Number(filter)) &&
      (full(a) + " " + a.license_no)
        .toLocaleLowerCase("tr")
        .includes(query.trim().toLocaleLowerCase("tr")),
  );
  const path = "events/" + race?.id + "/entries";
  return (
    <>
      <div className="switcher no-print">
        <button
          aria-pressed={!pool}
          onClick={() => {
            select([]);
            setTab("race");
          }}
        >
          <Flag />
          Yarışma kaydı
        </button>
        <button
          aria-pressed={pool}
          onClick={() => {
            select([]);
            setTab("pool");
          }}
        >
          <UsersRound />
          Sporcularım
        </button>
      </div>
      {!pool &&
        (!race ? (
          <p>
            Henüz seçilebilir yarışma yok. Sporcularım bölümünden okul havuzunu
            hazırlayabilirsiniz.
          </p>
        ) : (
          <>
            <label className="no-print">
              Yarışma seç
              <select
                value={race.id}
                onChange={(e) => {
                  selectEvent(Number(e.target.value));
                  select([]);
                  setFilter("");
                  search("");
                }}
              >
                {data.events.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                    {r.published ? "" : " (Taslak)"}
                  </option>
                ))}
              </select>
            </label>
            <div className="raceInfo">
              <span
                className={"status " + (race.registration_open ? "open" : "")}
              >
                {race.registration_open ? "Kayıtlar açık" : "Kayıtlar kapalı"}
              </span>
              <h2>{race.name}</h2>
              <b>{schoolName}</b>
              <div className="facts">
                <span>
                  <CalendarDays />
                  {date(race.starts_at)}
                </span>
                <span>
                  <MapPin />
                  {race.location}
                </span>
                {race.maps_url?.startsWith("https://") && (
                  <a
                    href={race.maps_url}
                    className="link"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Konuma git
                  </a>
                )}
              </div>
              {race.registration_mode === "auto" && (
                <p>
                  Kayıt aralığı · {date(race.registration_start_at)} –{" "}
                  {date(race.registration_end_at)}
                </p>
              )}
              <Links race={race} />
              {race.description && <p>{race.description}</p>}
            </div>
            <div className="numbers">
              {[
                ["Havuz", data.athletes.length],
                ["Kayıtlı", entries.length],
                ["Eksik SI", entries.filter((a) => !a.si_chip_no).length],
              ].map(([label, n]) => (
                <div key={label}>
                  <b>{n}</b>
                  {label}
                </div>
              ))}
            </div>
            <div className="row">
              <h2>Yarışmaya kayıtlı sporcular</h2>
              {entries.length > 0 && (
                <button
                  className="link no-print"
                  onClick={() => window.print()}
                >
                  <Printer />
                  Yazdır / PDF
                </button>
              )}
            </div>
            {!entries.length && <p>Bu yarışmaya henüz sporcu eklenmedi.</p>}
            {entries.map((a) => (
              <div className="application" key={a.id}>
                <div>
                  <b>{full(a)}</b>
                  <p>
                    {category(a)} · SI {a.si_chip_no || "—"}
                  </p>
                </div>
                {changeable && (
                  <button
                    className="link no-print"
                    onClick={() =>
                      confirm(full(a) + " yarışmadan çıkarılsın mı?") &&
                      save(path, { registration_id: a.id }, "DELETE")
                    }
                  >
                    Çıkar
                  </button>
                )}
              </div>
            ))}
            {race.categories.length > 0 && (
              <div className="limitList no-print">
                {race.categories.map((l) => (
                  <span key={l.category_id}>
                    {data.categories.find((c) => c.id === l.category_id)?.name}{" "}
                    ·{" "}
                    {
                      entries.filter((a) => a.category_id === l.category_id)
                        .length
                    }{" "}
                    / {l.school_limit ?? "∞"}
                  </span>
                ))}
              </div>
            )}
          </>
        ))}
      <div className="no-print">
        {(pool || changeable) && (
          <>
            <div className="row">
              <h2>Sporcu havuzu</h2>
              <button className="link" onClick={() => edit(null)}>
                <Plus />
                Sporcu ekle
              </button>
            </div>
            {editing !== undefined && (
              <PersonForm
                key={editing?.id ?? "add"}
                person={editing ?? undefined}
                cats={data.categories}
                seasons={data.seasons}
                save={save}
                cancel={() => edit(undefined)}
              />
            )}
            {data.athletes.length === 0 ? (
              <p>Henüz sporcu eklenmedi.</p>
            ) : (
              <>
                <div className="filters">
                  <input
                    type="search"
                    placeholder="Ad veya lisans ara"
                    aria-label="Sporcu ara"
                    value={query}
                    onChange={(e) => search(e.target.value)}
                  />
                  <select
                    value={filter}
                    aria-label="Kategori filtresi"
                    onChange={(e) => setFilter(e.target.value)}
                  >
                    <option value="">Tüm kategoriler</option>
                    {data.categories
                      .filter((c) =>
                        data.athletes.some((a) => a.category_id === c.id),
                      )
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ·{" "}
                          {data.seasons.find((s) => s.id === c.season_id)?.name}
                        </option>
                      ))}
                  </select>
                </div>
                {!visible.length && <p>Eşleşen sporcu yok.</p>}
                {visible.map((a) => {
                  const exists = entries.some((e) => e.athlete_id === a.id);
                  const eligible =
                    race?.categories.some(
                      (l) => l.category_id === a.category_id,
                    ) &&
                    data.categories.some(
                      (c) =>
                        c.id === a.category_id &&
                        c.active &&
                        c.gender === a.gender &&
                        a.birth_date >= c.born_from &&
                        a.birth_date <= c.born_until,
                    );
                  return (
                    <div className="application" key={a.id}>
                      <label className="tick">
                        {!pool && (
                          <input
                            type="checkbox"
                            disabled={exists || !eligible}
                            checked={exists || selected.includes(a.id)}
                            onChange={(e) =>
                              select(
                                e.target.checked
                                  ? [...selected, a.id]
                                  : selected.filter((id) => id !== a.id),
                              )
                            }
                          />
                        )}
                        <span>
                          {full(a)}
                          <small className="block">
                            {category(a)} · Lisans {a.license_no} · SI{" "}
                            {a.si_chip_no || "—"}
                          </small>
                        </span>
                      </label>
                      <div className="flex gap-3 items-center">
                        {!pool && (exists || !eligible) && (
                          <small>
                            {exists ? "Kayıtlı" : "Kategori uygun değil"}
                          </small>
                        )}
                        <button
                          className="link"
                          aria-label={full(a) + " düzenle"}
                          onClick={() => {
                            edit(a);
                            select([]);
                            setTimeout(
                              () =>
                                document
                                  .querySelector(".editor")
                                  ?.scrollIntoView({ block: "center" }),
                              0,
                            );
                          }}
                        >
                          <Pencil />
                        </button>
                        {pool && (
                          <button
                            aria-label={full(a) + " sil"}
                            onClick={() =>
                              confirm(
                                full(a) +
                                  " havuzdan kaldırılsın mı? Yarışma kayıtları korunur.",
                              ) && save("athletes/" + a.id, {}, "DELETE")
                            }
                          >
                            <Trash2 size={18} />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
                {!pool && (
                  <button
                    className="btn mt-4"
                    disabled={!selected.length || editing !== undefined}
                    onClick={async () => {
                      if (await save(path, { athlete_ids: selected }))
                        select([]);
                    }}
                  >
                    Yarışmaya ekle ({selected.length})
                  </button>
                )}
              </>
            )}
          </>
        )}
      </div>
    </>
  );
}

export function Competition({
  admin,
  schoolName,
  setup,
  version,
}: {
  admin: boolean;
  schoolName: string;
  setup: boolean;
  version: number;
}) {
  const [schools, setSchools] = useState<Named[]>([]);
  const [school, setSchool] = useState("");
  const [data, setData] = useState<Data>();
  const [busy, setBusy] = useState(false);
  const [message, notify] = useState("");
  const [error, fail] = useState("");
  const path = "panel" + (school ? "?school_id=" + school : "");
  useEffect(() => {
    let current = true;
    setData(undefined);
    notify("");
    fail("");
    if (admin && !setup)
      api<Directory>("directory")
        .then((d) => {
          if (current) setSchools(d.schools);
        })
        .catch((e) => fail(e.message));
    api<Data>(path)
      .then((d) => {
        if (current) setData(d);
      })
      .catch((e) => fail(e.message));
    return () => {
      current = false;
    };
  }, [path, version, setup, admin]);
  async function save(endpoint: string, body: object, method = "POST") {
    setBusy(true);
    notify("");
    fail("");
    try {
      const reply = await api<{ results?: { id: number; error?: string }[] }>(
        endpoint,
        { ...body, school_id: school },
        method,
      );
      if (reply.results) {
        const errors = reply.results.filter((r) => r.error);
        notify(reply.results.length - errors.length + " sporcu eklendi.");
        if (errors.length)
          fail(
            errors
              .map(
                (r) =>
                  (data?.athletes.filter((a) => a.id === r.id).map(full)[0] ||
                    "Sporcu") +
                  " · " +
                  r.error,
              )
              .join("\n"),
          );
      } else
        notify(
          method === "DELETE"
            ? "Kayıt kaldırıldı."
            : "Değişiklikler kaydedildi.",
        );
      setData(await api<Data>(path));
      return true;
    } catch (e) {
      fail((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="competition">
      {!data && !error && <p>Yükleniyor…</p>}
      <fieldset disabled={busy}>
        {admin && !setup && (
          <label className="no-print">
            İşlem yapılacak okul
            <select
              value={school}
              onChange={(e) => {
                setData(undefined);
                setSchool(e.target.value);
              }}
            >
              <option value="">Okul seçin</option>
              {schools.map((s) => (
                <option value={s.id} key={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {data &&
          (setup ? (
            <Setup data={data} save={save} />
          ) : (
            (!admin || school) && (
              <Roster
                data={data}
                save={save}
                admin={admin}
                schoolName={
                  schools.find((s) => s.id === Number(school))?.name ||
                  schoolName
                }
              />
            )
          ))}
      </fieldset>
      {(message || error) && (
        <div className="feedback no-print" role="status">
          <div>
            {message}
            {error && <p className="error whitespace-pre-line">{error}</p>}
          </div>
          <button
            onClick={() => {
              fail("");
              notify("");
            }}
          >
            Kapat
          </button>
        </div>
      )}
    </section>
  );
}

import { Links, Board } from "./Publishing";
import { Participants } from "./Reports";
import { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Compass,
  Moon,
  Sun,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  MapPin,
  Clock3,
  Megaphone,
  Menu,
  X,
  ChevronRight,
  GraduationCap,
  CalendarRange,
  UserRound,
} from "lucide-react";
import "@fontsource-variable/manrope";
import "./style.css";
import { api, type Feed, type Account, type Race } from "./api";
import { AccountPage } from "./Account";
import { Landscape } from "./Landscape";

const main = "https://orduoryantiring.com.tr/";
const date = (v: string, day = false) =>
  new Intl.DateTimeFormat("tr-TR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    weekday: day ? "long" : undefined,
  }).format(new Date(v.slice(0, 10) + "T12:00:00"));
const route = () => location.hash.slice(1) || "ana-sayfa";
const go = (v: string) => {
  location.hash = v;
};
function Brand() {
  return (
    <a className="brand" href="#ana-sayfa">
      <Compass size={39} strokeWidth={2.1} />
      <span>
        Ordu Oryantiring<small>OKUL SPORLARI</small>
      </span>
    </a>
  );
}
function EventCard({ race: r }: { race: Race }) {
  return (
    <article className="card race">
      <div className="flex items-center gap-3 flex-wrap">
        <span className={r.registration_open ? "status open" : "status"}>
          {r.registration_open ? "Kayıtlar açık" : "Kayıtlar kapalı"}
        </span>
        <small>{r.season}</small>
      </div>
      <h3>{r.name}</h3>
      <div className="facts">
        <span>
          <CalendarDays />
          {date(r.starts_at, true)}
        </span>
        <span>
          <Clock3 />
          {r.starts_at.slice(11, 16)}
        </span>
        <span>
          <MapPin />
          {r.location}
        </span>
      </div>
      {r.description && <p className="whitespace-pre-line">{r.description}</p>}
      {r.registration_open && r.registration_mode === "auto" && (
        <p>
          Son kayıt: {date(r.registration_end_at)} ·{" "}
          {r.registration_end_at.slice(11, 16)}
        </p>
      )}
      <Links race={r} />
      {!!r.participants_public && (
        <a className="link mr-5" href={"#sporcular/" + r.id}>
          Kayıtlı sporcular <ArrowRight />
        </a>
      )}
      {r.maps_url && /^https:\/\//i.test(r.maps_url) && (
        <a className="link" href={r.maps_url} target="_blank" rel="noreferrer">
          Konuma git <ArrowUpRight />
        </a>
      )}
    </article>
  );
}
function App() {
  const [page, setPage] = useState(route);
  const [dark, setDark] = useState(localStorage.getItem("tema") === "koyu");
  const [menu, setMenu] = useState(false);
  const [account, setAccount] = useState<Account>();
  const [feed, setFeed] = useState<Feed>();
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  async function refresh() {
    const res = await fetch("/api/school/me", { cache: "no-store" });
    if (res.status === 401) {
      setAccount(undefined);
      return;
    }
    if (!res.ok) {
      setAccount(undefined);
      throw Error("Oturum bilgileri alınamadı.");
    }
    setAccount(await res.json());
  }
  async function load() {
    setError("");
    try {
      setFeed(await api<Feed>("home"));
    } catch (e) {
      setError((e as Error).message);
    }
  }
  useEffect(() => {
    const navigate = () => {
      setPage(route());
      if (["ana-sayfa", "yarismalar", "duyurular"].includes(route()))
        void load();
      setMenu(false);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", navigate);
    refresh()
      .catch(() => setAccount(undefined))
      .finally(() => setReady(true));
    load();
    const timer = setInterval(load, 60000);
    return () => {
      window.removeEventListener("hashchange", navigate);
      clearInterval(timer);
    };
  }, []);
  useEffect(() => {
    localStorage.setItem("tema", dark ? "koyu" : "acik");
    document.documentElement.classList.toggle("dark", dark);
  }, [dark]);
  const board = /^(live|official)\/([1-9]\d*)$/.exec(page);
  const roster = /^sporcular\/([1-9]\d*)$/.exec(page)?.[1];
  const races = page === "yarismalar",
    news = page === "duyurular",
    home = page === "ana-sayfa";
  const panel = ["panel", "giris", "kayit"].includes(page);
  const nav = (
    <>
      {[
        ["ana-sayfa", "Ana Sayfa"],
        ["yarismalar", "Yarışmalar"],
        ["duyurular", "Duyurular"],
      ].map(([url, title]) => (
        <a
          key={url}
          aria-current={page === url ? "page" : undefined}
          href={"#" + url}
        >
          {title}
        </a>
      ))}
      <a href={main + "iletisim"}>
        İletişim <ArrowUpRight size={14} />
      </a>
    </>
  );
  return (
    <>
      <header>
        <div className="wrap top">
          <Brand />
          <nav>{nav}</nav>
          <div className="tools">
            <button
              aria-label={dark ? "Açık tema" : "Koyu tema"}
              onClick={() => setDark(!dark)}
            >
              {dark ? <Sun /> : <Moon />}
            </button>
            {account ? (
              <a href="#panel" className="btn">
                <UserRound />
                Panelim
              </a>
            ) : (
              <>
                <a href="#giris" className="login">
                  Giriş Yap
                </a>
                <a className="btn signup" href="#kayit">
                  Kayıt Ol
                </a>
              </>
            )}
            <button
              className="mobile"
              aria-label="Menü"
              aria-expanded={menu}
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
        {menu && (
          <nav className="drawer" onClick={() => setMenu(false)}>
            {nav}
            {!account && <a href="#kayit">Kayıt Ol</a>}
          </nav>
        )}
      </header>
      <main>
        {panel ? (
          ready ? (
            <AccountPage
              key={page}
              mode={page}
              account={account}
              refresh={refresh}
              close={() => go("ana-sayfa")}
              change={go}
            />
          ) : (
            <p className="wrap">Yükleniyor…</p>
          )
        ) : (
          <>
            {home && (
              <section className="hero">
                <Landscape />
                <div className="wrap intro">
                  <div className="eyebrow">
                    <span /> ORDU İL TEMSİLCİLİĞİ
                  </div>
                  <h1>
                    Okul Sporları
                    <br />
                    <em>Oryantiring</em>
                  </h1>
                  <p>
                    Ordu’daki okul yarışmalarını takip edin, okulunuz için
                    başvurun ve sporcularınızı yönetin.
                  </p>
                  <div className="flex gap-3 flex-wrap">
                    <a href="#yarismalar" className="btn">
                      Yarışmaları Gör <ArrowRight />
                    </a>
                    <a
                      className="btn secondary"
                      href={account ? "#panel" : "#kayit"}
                    >
                      <GraduationCap />
                      {account ? "Panelim" : "Öğretmen Kaydı"}
                    </a>
                  </div>
                </div>
              </section>
            )}
            <div className={"wrap sections " + (home ? "split" : "")}>
              {error && (
                <p className="wide error" role="alert">
                  {error} <button onClick={load}>Yeniden dene</button>
                </p>
              )}
              {!feed && !error && <p>Yükleniyor…</p>}
              {board && <Board key={page} kind={board[1]} id={board[2]} />}
              {roster && <Participants key={roster} id={roster} />}
              {!board && !roster && feed && !news && (
                <section>
                  <div className="heading">
                    <h2>
                      <CalendarRange />
                      {races ? "Yarışmalar" : "Yarışma Takvimi"}
                    </h2>
                    {home && (
                      <a href="#yarismalar">
                        Tümü <ChevronRight />
                      </a>
                    )}
                  </div>
                  {feed.events.length === 0 ? (
                    <div className="card empty">
                      <CalendarDays />
                      <h3>Henüz yarışma yayımlanmadı</h3>
                      <p>Yarışma tarihleri ve konumları burada yer alacak.</p>
                    </div>
                  ) : (
                    feed.events
                      .slice(0, home ? 1 : undefined)
                      .map((r) => <EventCard key={r.id} race={r} />)
                  )}
                </section>
              )}
              {!board && !roster && feed && !races && (
                <section>
                  <div className="heading">
                    <h2>
                      <Megaphone />
                      Duyurular
                    </h2>
                    {home && (
                      <a href="#duyurular">
                        Tümü <ChevronRight />
                      </a>
                    )}
                  </div>
                  <div className="card">
                    {!feed.news.length ? (
                      <div className="empty">
                        <Megaphone />
                        <h3>Henüz duyuru yok</h3>
                        <p>Yeni duyuruları buradan takip edebilirsiniz.</p>
                      </div>
                    ) : (
                      feed.news.slice(0, home ? 3 : undefined).map((n) => (
                        <details key={n.id}>
                          <summary>
                            <span>
                              <small>{date(n.published_at)}</small>
                              {n.title}
                            </span>
                            <ChevronRight />
                          </summary>
                          <p className="whitespace-pre-line">{n.body}</p>
                        </details>
                      ))
                    )}
                  </div>
                </section>
              )}
            </div>
          </>
        )}
      </main>
      <footer>
        <div className="wrap">
          <span>© {new Date().getFullYear()} Ordu Oryantiring</span>
          <a href={main}>
            Ana siteye git <ArrowUpRight size={16} />
          </a>
        </div>
      </footer>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);

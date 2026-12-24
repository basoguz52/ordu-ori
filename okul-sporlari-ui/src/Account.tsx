import { Publishing } from "./Publishing";
import { Reports } from "./Reports";
import { Competition } from "./Competition";
import { useState, useEffect, type FormEvent } from "react";
import {
  Eye,
  EyeOff,
  ShieldCheck,
  LogOut,
  School,
  Check,
  X,
} from "lucide-react";
import { api, type Account, type Application, type Directory } from "./api";

const labels = {
  approved: "Onaylandı",
  pending: "Onay bekliyor",
  rejected: "Reddedildi",
  suspended: "Askıya alındı",
};
function Password({ confirm = false, login = false }) {
  const [visible, setVisible] = useState(false);
  return (
    <label>
      {confirm ? "Şifre tekrarı" : "Şifre"}
      <span className="password">
        <input
          name={confirm ? "password_confirm" : "password"}
          required
          type={visible ? "text" : "password"}
          minLength={login ? undefined : 8}
          autoComplete={login ? "current-password" : "new-password"}
          placeholder={login ? "Şifreniz" : "En az 8 karakter"}
        />
        <button
          type="button"
          aria-label={visible ? "Şifreyi gizle" : "Şifreyi göster"}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff /> : <Eye />}
        </button>
      </span>
    </label>
  );
}

function SchoolFields({ create = false }) {
  const [directory, setDirectory] = useState<Directory>();
  const [district, setDistrict] = useState("");
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    api<Directory>("directory")
      .then(setDirectory)
      .catch((e) => setError(e.message));
  }, []);
  if (!directory) return <p role="status">{error || "İlçeler yükleniyor…"}</p>;
  const schools = directory.schools.filter(
    (s) =>
      s.district_id === Number(district) &&
      s.name.toLocaleLowerCase("tr").includes(search.toLocaleLowerCase("tr")),
  );
  return (
    <>
      <label>
        İlçe
        <select
          name="district_id"
          required
          value={district}
          onChange={(e) => {
            setDistrict(e.target.value);
            setSearch("");
          }}
        >
          <option value="">İlçe seçin</option>
          {directory.districts.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
        </select>
      </label>
      {create ? (
        <label>
          Okul adı
          <input required maxLength={180} name="name" />
        </label>
      ) : (
        <>
          <label>
            Okul ara
            <input
              type="search"
              disabled={!district}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Okul adıyla filtrele"
            />
          </label>
          <label className="wide">
            Okul
            <select
              name="school_id"
              key={district + search}
              required
              defaultValue=""
            >
              <option value="">
                {!district
                  ? "Önce ilçe seçin"
                  : schools.length
                    ? "Okul seçin"
                    : "Eşleşen okul bulunamadı"}
              </option>
              {schools.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
    </>
  );
}

type Props = {
  mode: string;
  account?: Account;
  refresh: () => Promise<void>;
  close: () => void;
  change: (mode: string) => void;
};
export function AccountPage({ mode, account, refresh, close, change }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [applications, setApplications] = useState<Application[]>([]);
  const [schoolVersion, setSchoolVersion] = useState(0);
  const [tab, setTab] = useState("base");
  const admin = !!account?.user.is_admin;
  const membership = account?.membership;
  const approved = membership?.status === "approved" && !!membership.active;
  const signup = mode === "kayit";
  async function loadApplications() {
    setApplications(
      (await api<{ items: Application[] }>("admin/teachers")).items,
    );
  }
  useEffect(() => {
    if (admin) loadApplications().catch((e) => setError(e.message));
  }, [account]);
  async function perform(fn: () => Promise<void>) {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form));
    perform(async () => {
      if ((signup || account) && !data.district_id)
        throw Error("Lütfen ilçe ve okul bilgilerini bekleyin.");
      if (account) {
        if (admin) {
          await api("admin/schools", data);
          setNotice("Okul eklendi.");
          setSchoolVersion((value) => value + 1);
        } else {
          await api("applications", data);
          await refresh();
        }
        return;
      }
      if (signup) {
        if (data.password !== data.password_confirm)
          throw Error("Şifreler eşleşmiyor.");
        await api("register", data);
      }
      await api("login", { email: data.email, password: data.password });
      await refresh();
      change("panel");
    });
  }
  const feedback = (
    <>
      {error && (
        <p className="error wide" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="wide" role="status">
          {notice}
        </p>
      )}
    </>
  );
  if (!account)
    return (
      <section className={"card auth " + (signup ? "" : "compact")}>
        <button onClick={close} className="close" aria-label="Ana sayfaya dön">
          <X />
        </button>
        <School className="accent" size={32} />
        <h1>{signup ? "Öğretmen kaydı" : "Giriş yap"}</h1>
        <p>
          {signup
            ? "Hesabınızı oluşturun. Okulunuz onaylandığında sporcu işlemleri açılacak."
            : "Öğretmen veya yönetici hesabınızla giriş yapın."}
        </p>
        <form onSubmit={submit}>
          {signup && (
            <label>
              Ad soyad
              <input
                required
                autoComplete="name"
                name="full_name"
                maxLength={100}
              />
            </label>
          )}
          <label>
            E-posta
            <input
              name="email"
              required
              type="email"
              autoComplete="email"
              maxLength={190}
            />
          </label>
          {signup && (
            <label className="wide">
              Telefon numarası
              <input
                name="phone_number"
                required
                type="tel"
                autoComplete="tel"
                placeholder="05XX XXX XX XX"
              />
            </label>
          )}
          <Password login={!signup} />
          {signup ? (
            <>
              <Password confirm />
              <SchoolFields />
            </>
          ) : (
            <a href="https://orduoryantiring.com.tr/sifremi-unuttum">
              Şifremi unuttum
            </a>
          )}
          {feedback}
          <button className="btn wide" disabled={busy}>
            {busy ? "Gönderiliyor…" : signup ? "Kayıt ol" : "Giriş yap"}
          </button>
        </form>
        <button
          className="link"
          onClick={() => change(signup ? "giris" : "kayit")}
        >
          {signup ? "Zaten hesabım var, giriş yap" : "Öğretmen hesabı oluştur"}
        </button>
      </section>
    );
  return (
    <section className="card auth dashboard">
      <div className="flex items-center justify-between gap-3">
        <ShieldCheck className="accent" />
        <button
          className="link"
          disabled={busy}
          onClick={() =>
            perform(async () => {
              await api("logout", {});
              await refresh();
              close();
            })
          }
        >
          <LogOut size={16} /> Çıkış yap
        </button>
      </div>
      <h1>{account.user.full_name}</h1>
      {feedback}
      {(admin || approved) && (
        <div className="switcher no-print">
          <button aria-pressed={tab === "base"} onClick={() => setTab("base")}>
            {admin ? "Okullar ve öğretmenler" : "Genel bakış"}
          </button>
          {admin && (
            <>
              <button
                aria-pressed={tab === "setup"}
                onClick={() => setTab("setup")}
              >
                Yarışma yönetimi
              </button>
              <button
                aria-pressed={tab === "entries"}
                onClick={() => setTab("entries")}
              >
                Okul kayıtları
              </button>
              <button
                aria-pressed={tab === "reports"}
                onClick={() => setTab("reports")}
              >
                SI ve raporlar
              </button>
              <button
                aria-pressed={tab === "publish"}
                onClick={() => setTab("publish")}
              >
                Yayınlar
              </button>
            </>
          )}
          <button
            aria-pressed={tab === "profile"}
            onClick={() => setTab("profile")}
          >
            Profilim
          </button>
        </div>
      )}
      {(admin || approved) && tab === "profile" ? (
        <>
          <h2>Profilim</h2>
          <p>
            {account.user.email} · Ortak hesap bilgileriniz iki sitede de
            güncellenir.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const body = Object.fromEntries(new FormData(e.currentTarget));
              perform(async () => {
                await api("profile", body, "PUT");
                await refresh();
                setNotice("Profil güncellendi.");
              });
            }}
          >
            <label>
              Ad soyad
              <input
                name="full_name"
                maxLength={100}
                required
                defaultValue={account.user.full_name}
              />
            </label>
            <label>
              Telefon
              <input
                name="phone_number"
                type="tel"
                maxLength={20}
                required
                defaultValue={account.user.phone_number || ""}
              />
            </label>
            <button className="btn" disabled={busy}>
              Profili kaydet
            </button>
          </form>
          <h2>Şifre değiştir</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.currentTarget;
              const body = Object.fromEntries(new FormData(form));
              perform(async () => {
                await api("password", body);
                form.reset();
                setNotice("Şifre değiştirildi.");
              });
            }}
          >
            <label className="wide">
              Şimdiki şifre
              <input
                name="current_password"
                required
                type="password"
                autoComplete="current-password"
              />
            </label>
            <label>
              Yeni şifre
              <input
                name="new_password"
                required
                type="password"
                minLength={8}
                autoComplete="new-password"
              />
            </label>
            <label>
              Yeni şifre tekrarı
              <input
                name="new_password_confirm"
                required
                type="password"
                minLength={8}
                autoComplete="new-password"
              />
            </label>
            <button className="btn" disabled={busy}>
              Şifreyi değiştir
            </button>
          </form>
        </>
      ) : admin && tab === "publish" ? (
        <Publishing />
      ) : admin && tab === "reports" ? (
        <Reports />
      ) : admin && tab !== "base" ? (
        <Competition
          key={tab}
          admin
          schoolName=""
          setup={tab === "setup"}
          version={schoolVersion}
        />
      ) : admin ? (
        <>
          <h2>Okul yönetimi</h2>
          <form onSubmit={submit}>
            <SchoolFields create key={schoolVersion} />
            <button className="btn" disabled={busy}>
              Okul ekle
            </button>
          </form>
          <h2>Öğretmen başvuruları</h2>
          {applications.length === 0 && <p>Başvuru bulunmuyor.</p>}
          {applications.map((a) => (
            <div className="application" key={a.id}>
              <div>
                <b>{a.full_name}</b>
                <p>
                  {a.school_name} · {labels[a.status]}
                </p>
              </div>
              {a.status !== "rejected" && (
                <div className="flex gap-3 flex-wrap">
                  {(a.status === "approved"
                    ? ["suspended"]
                    : ["approved", "rejected"]
                  ).map((status) => (
                    <button
                      disabled={busy}
                      key={status}
                      className="link"
                      onClick={() =>
                        perform(async () => {
                          await api(
                            "admin/teachers/" + a.id,
                            { status },
                            "PUT",
                          );
                          await loadApplications();
                        })
                      }
                    >
                      {status === "approved"
                        ? "Onayla"
                        : status === "rejected"
                          ? "Reddet"
                          : "Askıya al"}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </>
      ) : (
        <>
          {membership && (
            <>
              <h2>{membership.name}</h2>
              <p>
                {membership.active ? labels[membership.status] : "Okul pasif"}
              </p>
            </>
          )}
          {membership?.status === "pending" && (
            <p>
              Yönetici okul bağlantınızı onayladığında sporcularınıza
              erişebilirsiniz.
            </p>
          )}
          {approved && (
            <Competition
              key={membership.name}
              admin={false}
              schoolName={membership.name}
              setup={false}
              version={schoolVersion}
            />
          )}
          {(!membership || membership.status === "rejected") && (
            <form onSubmit={submit}>
              <SchoolFields />
              <button className="btn wide" disabled={busy}>
                Okul başvurusu yap
              </button>
            </form>
          )}
          <button
            className="link"
            disabled={busy}
            onClick={() =>
              perform(async () => {
                await refresh();
                setSchoolVersion((v) => v + 1);
              })
            }
          >
            <Check size={16} /> Durumu yenile
          </button>
        </>
      )}
    </section>
  );
}

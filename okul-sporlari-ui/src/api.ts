export type Race = {
  id: number;
  name: string;
  season: string;
  description: string | null;
  starts_at: string;
  location: string;
  maps_url: string | null;
  publications?: Record<string, string>;
  ftp_enabled?: number;
  participants_public: number;
  registration_open: boolean;
  registration_end_at: string;
  registration_mode: string;
};
export type News = {
  id: number;
  title: string;
  body: string;
  published_at: string;
};
export type Feed = { events: Race[]; news: News[] };
export type Directory = {
  districts: { id: number; name: string }[];
  schools: { id: number; name: string; district_id: number }[];
};
export type Account = {
  user: {
    full_name: string;
    is_admin: boolean;
    email: string;
    phone_number: string | null;
  };
  membership: null | {
    status: "pending" | "approved" | "rejected" | "suspended";
    name: string;
    active: number;
  };
};
export type Application = {
  id: number;
  school_name: string;
  full_name: string;
  status: NonNullable<Account["membership"]>["status"];
};
export type Athlete = { id: number; first_name: string; last_name: string };
export async function api<T>(
  path: string,
  data?: object,
  method = data ? "POST" : "GET",
): Promise<T> {
  const token = document.cookie
    .split("; ")
    .find((c) => c.startsWith("SCHOOL-XSRF-TOKEN="))
    ?.split("=")[1];
  const response = await fetch("/api/school/" + path, {
    method,
    body: data instanceof FormData ? data : JSON.stringify(data),
    headers: {
      ...(data instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      "X-CSRF-Token": token || "",
    },
    cache: "no-store",
  }).catch(() => {
    throw Error("Sunucuya ulaşılamadı. Bağlantınızı kontrol edin.");
  });
  if (response.status === 204) return undefined as T;
  const json = await response.json().catch(() => {
    throw Error("Sunucudan yanıt alınamadı.");
  });
  if (!response.ok) {
    const messages: Record<string, string> = {
      invalid_credentials: "E-posta veya şifre hatalı.",
      account_pending: "Hesabınız onay bekliyor.",
      account_rejected: "Hesabınız onaylanmadı.",
      csrf_mismatch: "Oturum süresi doldu. Lütfen tekrar deneyin.",
      unauthorized: "Lütfen tekrar giriş yapın.",
    };
    throw Object.assign(
      Error(
        messages[json.error?.code] ||
          json.error?.message ||
          "İşlem tamamlanamadı.",
      ),
      { status: response.status },
    );
  }
  return json;
}

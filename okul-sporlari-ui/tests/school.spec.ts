import { test, expect } from "@playwright/test";
test("Mobil gezinme, tema ve sayfa genişliği", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Yarışma Takvimi")).toBeVisible();
  for (const width of [1440, 820, 390, 320]) {
    await page.setViewportSize({ width, height: 850 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  }
  await page.getByRole("button", { name: "Koyu tema" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveClass("dark");
  await page.getByRole("button", { name: "Menü" }).click();
  await page.locator("nav:visible").getByText("Yarışmalar").click();
  await expect(page.getByRole("heading", { name: "Yarışmalar" })).toBeVisible();
});
test("Yeni öğretmen okul onayından sonra havuzu görür", async ({
  page,
  browser,
}) => {
  const { TEST_ADMIN_EMAIL, TEST_ADMIN_PASSWORD } = process.env;
  test.skip(
    !TEST_ADMIN_EMAIL || !TEST_ADMIN_PASSWORD,
    "Test yönetici hesabı gerekli",
  );
  const admin = await browser.newPage();
  const name = "Deneme " + Date.now();
  await admin.goto("/#giris");
  await admin.getByLabel("E-posta").fill(TEST_ADMIN_EMAIL!);
  await admin.locator("[name=password]").fill(TEST_ADMIN_PASSWORD!);
  await admin.locator("form .btn").click();
  await admin.locator("select").selectOption("2");
  await admin.getByLabel("Okul adı").fill(name);
  await admin.locator("form .btn").click();
  await expect(admin.getByText("Okul eklendi.")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 830 });
  await page.goto("/#kayit");
  const password = crypto.randomUUID();
  for (const [key, value] of Object.entries({
    full_name: name,
    email: crypto.randomUUID() + "@example.test",
    phone_number: "05551234567",
    password,
    password_confirm: password,
  })) {
    await page.locator("[name=" + key + "]").fill(value);
  }
  await page.getByLabel("İlçe").selectOption("2");
  await page.getByLabel("Okul ara").fill(name);
  await page.locator("[name=school_id]").selectOption({ label: name });
  await page.locator("form .btn").click();
  await expect(page.getByText("Onay bekliyor")).toBeVisible();
  await expect(page.getByText("Sporcularım")).toHaveCount(0);
  await admin.reload();
  const row = admin.locator(".application").filter({ hasText: name });
  await row.getByText("Onayla", { exact: true }).click();
  await expect(row).toContainText("Onaylandı");
  await page.getByText("Durumu yenile").click();
  await expect(page.getByText("Sporcularım")).toBeVisible();
  // Yönetici yarışmayı kurar, öğretmen aynı yarışmaya tek kişilik kayıt yapar.
  await admin.getByText("Yarışma yönetimi").click();
  const adminForm = admin.locator(".competition");
  const put = async (field: string, value: string) =>
    adminForm.locator("[name=" + field + "]").fill(value);
  const season = "Yıl " + Date.now();
  await admin.getByLabel("Yeni yıl").fill(season);
  await admin.getByText("Yıl ekle").click();
  await admin.getByLabel("Çalışılacak yıl").selectOption({ label: season });
  await admin.getByLabel("Kategori adı").fill(name);
  await put("code", "YK");
  await put("born_from", "2010-01-01");
  await put("born_until", "2015-12-31");
  await adminForm.locator("[name=gender]").selectOption("F");
  await admin.getByText("Kategoriyi kaydet").click();
  await expect(adminForm.locator(".application")).toContainText(name);
  await adminForm.getByText("Yarışmalar", { exact: true }).click();
  await admin.getByLabel("Yarışma adı").fill(name);
  await put("starts_at", "2099-03-15T10:00");
  await put("location", "Altınordu");
  await put("registration_start_at", "2020-01-01T10:00");
  await put("registration_end_at", "2099-03-13T23:59");
  await adminForm.locator("[name=participants_public]").check();
  await adminForm.locator("[name=published]").check();
  await adminForm.locator(".quota input[type=checkbox]").check();
  await adminForm.locator(".quota input[type=number]").fill("1");
  await admin.getByText("Yarışmayı kaydet").click();
  await expect(adminForm.locator(".application")).toContainText(name);
  await page.reload();
  const panel = page.locator(".competition");
  await page.getByLabel("Yarışma seç").selectOption({ label: name });
  await page.getByText("Sporcu ekle", { exact: true }).click();
  for (const [key, value] of Object.entries({
    first_name: "İpek",
    last_name: "Örnek",
    birth_date: "2012-05-11",
    license_no: "00123",
  })) {
    await panel.locator("[name=" + key + "]").fill(value);
  }
  await panel.locator("[name=gender]").selectOption("F");
  await panel
    .locator("[name=category_id]")
    .selectOption({ label: name + " · " + season });
  await panel.getByText("Kaydet", { exact: true }).click();
  await panel.locator(".application input[type=checkbox]").check();
  await panel.getByText("Yarışmaya ekle (1)").click();
  await expect(panel.getByText("Kayıtlı", { exact: true })).toBeVisible();
  await expect(panel.getByText("Çıkar", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  const visitor = await browser.newPage({
    viewport: { width: 390, height: 820 },
  });
  await visitor.goto("/#yarismalar");
  await visitor
    .locator(".race")
    .filter({ hasText: name })
    .getByText("Kayıtlı sporcular")
    .click();
  await expect(visitor.locator(".runner")).toContainText("İpek Örnek");
  await visitor.getByLabel("Sporcu ara").fill("ipek");
  await expect(
    visitor.getByText("1 sporcu · 1 okul · 1 kategori"),
  ).toBeVisible();
  await visitor.getByLabel("Sporcu ara").fill("Ali");
  await expect(visitor.locator(".runner")).toHaveCount(0);
  await visitor.close();
  await admin.getByText("SI ve raporlar").click();
  await admin
    .getByLabel("Rapor için yarışma")
    .selectOption({ label: name + " · 2099-03-15" });
  await admin.getByLabel("SI İpek Örnek").fill("998899");
  await admin.getByText("SI kaydet (1)").click();
  await expect(admin.getByText("1 SI kaydı güncellendi.")).toBeVisible();
  await admin.getByText("Eksik SI", { exact: true }).click();
  await expect(admin.locator(".runner")).toHaveCount(0);
  await admin.getByRole("button", { name: "Kiralık SI" }).click();
  await expect(admin.getByLabel("SI İpek Örnek")).toHaveValue("998899");
  for (const label of ["Sporcular", "Öğretmenler"]) {
    const download = admin.waitForEvent("download");
    await admin.getByText(label + " Excel").click();
    await (await download).saveAs(test.info().outputPath(label + ".xlsx"));
  }
  await admin.emulateMedia({ media: "print" });
  await expect(admin.locator(".attendance")).toBeVisible();
  await expect(admin.locator(".runner")).toBeHidden();
  await admin.pdf({ path: test.info().outputPath("liste.pdf") });
  await admin.emulateMedia({ media: "screen" });
  await admin.getByText("Yayınlar", { exact: true }).click();
  await admin
    .getByLabel("Yayın için yarışma")
    .selectOption({ label: name + " · 2099-03-15" });
  await admin.getByLabel("Duyuru başlığı").fill(name);
  await admin.getByLabel("Duyuru metni").fill("Toplanma alanı");
  await admin.getByLabel("Duyuruyu yayımla").check();
  await admin.getByText("Duyuruyu kaydet").click();
  await expect(
    admin.locator(".application").filter({ hasText: name }),
  ).toBeVisible();
  await admin
    .locator("input[type=file]")
    .setInputFiles(test.info().outputPath("liste.pdf"));
  await admin.getByLabel("PDF’yi kontrol ettim").check();
  await admin.getByText("Dosyayı yayımla").click();
  await expect(
    admin.getByRole("link", { name: "Yarışma bülteni · PDF" }),
  ).toBeVisible();
  await admin.getByLabel("Yayın türü").selectOption("live");
  const html =
    '<html><body><a id="x"></a><table><tr><td id="c00">YK (1/1)</td></tr></table><table></table><table><tr><td>1</td><td>998899</td><td>İpek Örnek</td><td>Okul</td><td>25:14</td></tr></table></body></html>';
  await admin
    .locator("input[type=file]")
    .setInputFiles({
      name: "live.html",
      mimeType: "text/html",
      buffer: Buffer.from(html),
    });
  await admin.getByText("Dosyayı yayımla").click();
  const live = admin.getByRole("link", { name: "Canlı sonuçlar" });
  await expect(live).toBeVisible();
  const publicPage = await browser.newPage();
  await publicPage.goto("/" + (await live.getAttribute("href")));
  await expect(publicPage.locator(".runner")).toContainText("25:14");
  await expect(publicPage.locator(".runner")).not.toContainText("998899");
  await publicPage.close();
  admin.on("dialog", (d) => d.accept());
  await admin.getByText("Yayından kaldır").click();
  await expect(live).toHaveCount(0);
  page.on("dialog", (d) => d.accept());
  await panel.getByText("Çıkar", { exact: true }).click();
  await expect(panel.getByText("Çıkar", { exact: true })).toHaveCount(0);
  await panel.getByText("Sporcularım").click();
  await panel.getByLabel("İpek Örnek düzenle").click();
  await panel.locator("[name=si_chip_no]").fill("1234");
  await panel.getByText("Kaydet", { exact: true }).click();
  await expect(panel.locator(".application")).toContainText("SI 1234");
  await panel.getByLabel("İpek Örnek sil").click();
  await expect(panel.locator(".application")).toHaveCount(0);
  await admin.getByText("Okullar ve öğretmenler").click();
  await row.getByText("Askıya al").click();
  await expect(row).toContainText("Askıya alındı");
  await page.getByText("Durumu yenile").click();
  await expect(page.getByText("Askıya alındı")).toBeVisible();
  await expect(page.getByText("Sporcularım")).toHaveCount(0);
  await admin.close();
});

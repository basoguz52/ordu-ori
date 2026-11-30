// FTP-Deploy-Action'ın sunucuda tuttuğu kayıt dosyasını (.ftp-deploy-sync-state.json) üretir.
//
// Neden: Paket zip olarak elle yüklenip cPanel'de açıldığında, sonraki otomatik deploy sunucuda ne
// olduğunu bu dosyadan anlar ve yalnızca farkları gönderir. Dosya, aracın KENDİ kodu
// (@samkirkland/ftp-deploy getLocalFiles) ile üretilir; biçim birebir aynıdır.
//
// Kullanım: node make-sync-state.cjs <paket-klasörü>   (ftp-deploy paketi NODE_PATH'te olmalı)
const fs = require("fs");
const path = require("path");
const { getLocalFiles } = require("@samkirkland/ftp-deploy/dist/localFiles");
const { excludeDefaults } = require("@samkirkland/ftp-deploy/dist/module");

const STATE_NAME = ".ftp-deploy-sync-state.json";

(async () => {
  const dir = process.argv[2];
  if (!dir || !fs.existsSync(dir)) {
    console.error("Kullanım: node make-sync-state.cjs <paket-klasörü>");
    process.exit(1);
  }
  const localDir = dir.endsWith("/") ? dir : dir + "/";
  const statePath = path.join(localDir, STATE_NAME);
  if (fs.existsSync(statePath)) fs.unlinkSync(statePath); // kendini listeye katmasın

  // Deploy adımıyla aynı ayarlar: varsayılan exclude'lar.
  const state = await getLocalFiles({ "local-dir": localDir, exclude: excludeDefaults });
  // Araç dosyayı 4 boşluk girintiyle yazar (deploy.js createLocalState).
  fs.writeFileSync(statePath, JSON.stringify(state, undefined, 4), { encoding: "utf8" });

  const files = state.data.filter((r) => r.type === "file").length;
  const folders = state.data.length - files;
  console.log(`${statePath}: ${files} dosya, ${folders} klasör kaydedildi`);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

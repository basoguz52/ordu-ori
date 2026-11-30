-- Yarışma fotoğrafları ve haritaları
--
--  1) events.photos_url: yarışmanın fotoğraf albümü linki (Google Drive/Fotoğraflar, Flickr vb.).
--     Fotoğraflar siteye yüklenmez; yalnızca link tutulur.
--  2) event_files.kind'a `maps`: yarışma haritaları PDF'i (bülten gibi yüklenir, sürümlenir).
--     Haritalar public sitede yarışmanın bitiş tarihinden SONRA görünür (adil yarış);
--     admin panelde her zaman görünür.
--
-- Tekrar çalıştırılabilir (IF NOT EXISTS / MODIFY aynı tanımla).

ALTER TABLE `events`
  ADD COLUMN IF NOT EXISTS `photos_url` varchar(500) DEFAULT NULL AFTER `counts_for_season`;

ALTER TABLE `event_files`
  MODIFY COLUMN `kind` enum(
    'bulletin',
    'oncikis',
    'kesincikis',
    'results_overall',
    'results_splits',
    'results_official',
    'results_bulk',
    'skb',
    'maps',
    'other'
  ) NOT NULL;

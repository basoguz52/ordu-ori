-- Puan dışı kurallar için:
--  1) OE2010 CSV'sindeki kategori adı ("Uzun") sonuç satırında saklanır. Sitede kaydı olmayan
--     kategori kodlarında da "Yeni Başlayan" gibi kurallar ada göre uygulanabilsin.
--  2) `status` serbest metin (varchar) olur: tasnif dışı için yeni `TD` durumu eklendi
--     (önceden ENUM ise yeni değer reddedilirdi).
--
-- Tekrar çalıştırılabilir (IF NOT EXISTS / MODIFY aynı tanımla).

ALTER TABLE `event_results`
  ADD COLUMN IF NOT EXISTS `category_name` varchar(190) DEFAULT NULL AFTER `category_code`,
  MODIFY `status` varchar(10) NOT NULL DEFAULT 'OK';

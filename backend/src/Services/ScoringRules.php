<?php

namespace App\Services;

/**
 * Puan dışı kurallar (ferdi puan ve sezon tablosu için ortak).
 *
 *  - "Yeni Başlayan" kategorileri puana dahil edilmez: sporcular süreleriyle listelenir,
 *    sıra ve puan almaz, sezon tablosuna girmez. Kategori ADINA göre tanınır (kod değişse de çalışsın).
 *  - Tasnif dışı (OE2010 "td" sütunu = X) sporcular durum `TD` ile kaydedilir; puan/sıra almaz,
 *    birincinin süresine katılmaz, sezon tablosuna girmez. (`NC` = sıralama dışı: süresiz "OK" ya da
 *    bilinmeyen tasnif kodu; sezon tablosunda kalır.)
 */
final class ScoringRules
{
    public const NOT_CLASSIFIED = 'TD';

    /**
     * "YENİ BAŞLAYAN Erkek", "yeni baslayan", "Yeni  Başlayan-K" → true.
     * Birden fazla ad verilebilir (sitedeki kategori adı + CSV'deki ad); biri eşleşirse yeter.
     */
    public static function isUnscoredCategory(?string ...$names): bool
    {
        foreach ($names as $name) {
            if ($name !== null && $name !== '' && str_contains(self::normalize($name), 'yeni baslayan')) {
                return true;
            }
        }
        return false;
    }

    /** Türkçe büyük/küçük harf + aksan farklarını yok sayan karşılaştırma biçimi. */
    private static function normalize(string $s): string
    {
        $s = strtr($s, ['İ' => 'i', 'I' => 'ı']);
        $s = mb_strtolower($s, 'UTF-8');
        $s = strtr($s, ['ı' => 'i', 'ş' => 's', 'ğ' => 'g', 'ç' => 'c', 'ö' => 'o', 'ü' => 'u', 'i̇' => 'i']);
        return (string)preg_replace('/[\s_\-]+/u', ' ', $s);
    }
}

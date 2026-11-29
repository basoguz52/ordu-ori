<?php

namespace App\Services;

/**
 * Puan dışı kurallar (ferdi puan ve sezon tablosu için ortak).
 *
 *  - "Yeni Başlayan" kategorileri puana dahil edilmez: sporcular süreleriyle listelenir,
 *    sıra ve puan almaz, sezon tablosuna girmez. Kategori ADINA göre tanınır (kod değişse de çalışsın).
 *  - Tasnif dışı (OE2010 "td" sütunu = X) sporcular durum `NC` ile kaydedilir; puan/sıra almaz,
 *    birincinin süresine katılmaz, sezon tablosuna girmez.
 */
final class ScoringRules
{
    public const NOT_CLASSIFIED = 'NC';

    /** "YENİ BAŞLAYAN Erkek", "yeni baslayan", "Yeni  Başlayan-K" → true */
    public static function isUnscoredCategory(?string $name): bool
    {
        if ($name === null || $name === '') {
            return false;
        }
        return str_contains(self::normalize($name), 'yeni baslayan');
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

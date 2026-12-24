<?php

namespace App\Services;

final class SchoolStandings
{
    private static function key(string $text): string
    {
        return preg_replace('/[^\pL\pN]/u', '', mb_strtolower(strtr($text, ['İ'=>'i','I'=>'ı'])));
    }

    private static function html(string $raw): array
    {
        SchoolRaces::check((bool)preg_match('~</html>\s*$~i', $raw), 'HTML aktarımı tamamlanmamış.');
        if (!mb_check_encoding($raw, 'UTF-8')) {
            $raw = mb_convert_encoding($raw, 'UTF-8', 'Windows-1254');
        }
        $doc = new \DOMDocument();
        $doc->loadHTML('<?xml encoding="utf-8" ?>'.preg_replace('~<meta\b[^>]*>~i', '', $raw),
            LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING);
        $xpath = new \DOMXPath($doc);
        $rows = [];
        foreach ($xpath->query('//a[@id]') as $anchor) {
            $title = $xpath->evaluate('string(following-sibling::table[1]//*[@id="c00"])', $anchor);
            if (!$title) continue;
            $category = preg_replace('~\s*\(\d+(?:/\d+)?\).*~u', '', $title);
            $table = $xpath->query('following-sibling::table[3]', $anchor)->item(0);
            SchoolRaces::check((bool)$table, 'Kategori tablosu eksik.');
            foreach ($xpath->query('.//tr', $table) as $tr) {
                $cells = [];
                foreach ($xpath->query('./td', $tr) as $td) {
                    $cells[] = trim(preg_replace('/\s+/u', ' ', $td->textContent));
                }
                if (!implode('', $cells)) continue;
                SchoolRaces::check(count($cells) >= 5 && $cells[2] !== '', 'Eksik OE2010 satırı.');
                [$place,$chip,$name,,$time] = $cells;
                $status = match (self::key($time ?: $place)) {
                    'dns','çıkmadı' => 'DNS', 'dnf','terk' => 'DNF', 'mp','eh','eksikhedef' => 'MP',
                    'dsq','disq','diskalifiye' => 'DSQ', 'ot','süreaşımı' => 'OT',
                    'td','nc' => 'TD', default => 'OK',
                };
                if (in_array(self::key($place), ['td','nc'], true)) $status = 'TD';
                $seconds = strlen($time) <= 10 ? ResultImportService::parseTime($time) : null;
                SchoolRaces::check($status !== 'OK' || ($seconds > 0 && preg_match('/^\d+(:[0-5]\d){1,2}$/D', $time)),
                    'Geçersiz süre veya durum.');
                $rows[] = [$category, $name, $chip, $status, $seconds];
            }
        }
        return $rows;
    }

    private static function csv(string $raw): array
    {
        try {
            $parsed = ResultImportService::parseCsv($raw);
        } catch (\TypeError) {
            SchoolRaces::check(false, 'CSV süresi geçersiz.');
        }
        $lines = preg_split('/\r\n|\n|\r/', trim($raw), -1, PREG_SPLIT_NO_EMPTY);
        $width = count(str_getcsv(array_shift($lines), ';', '"', ''));
        SchoolRaces::check(count($lines) === count($parsed), 'CSV satırları eksik.');
        $rows = [];
        foreach ($parsed as $i => $row) {
            $fields = str_getcsv($lines[$i], ';', '"', '');
            SchoolRaces::check(count($fields) === $width && $row['status'] !== 'NC' &&
                ($row['status'] !== 'OK' || preg_match('/^\d+(:[0-5]\d){1,2}$/D', trim($fields[13]))),
                'CSV satırındaki süre veya durum geçersiz.');
            $rows[] = [$row['category_code'], $row['first_name'].' '.$row['last_name'],
                $row['chip'], $row['status'], $row['time_sec']];
        }
        return $rows;
    }

    public static function parse(int $event, string $raw, bool $csv): array
    {
        $input = $csv ? self::csv($raw) : self::html($raw);
        SchoolRaces::check(count($input) > 0, 'Sonuç bulunamadı.');
        $index = [];
        foreach (SchoolReports::rows($event) as $r) {
            foreach ([$r->cat_name, $r->cat_code] as $cat) {
                foreach ([$r->first_name.$r->last_name, $r->last_name.$r->first_name] as $name) {
                    $index[self::key($cat)][self::key($name)][$r->id] = $r;
                }
            }
        }
        $seen = $groups = [];
        foreach ($input as $i => [$category,$name,$chip,$status,$seconds]) {
            $matches = $index[self::key($category)][self::key($name)] ?? [];
            if ($chip && ctype_digit((string)$chip)) {
                $matches = array_filter($matches, fn($r) => (string)$r->si_chip_no === (string)$chip);
            }
            $r = reset($matches);
            SchoolRaces::check(count($matches) === 1 && !isset($seen[$r->id]),
                ($i+1).'. sonuç eşleşmedi veya yinelendi. Kategori, ad ve SI bilgilerini kontrol edin.');
            $seen[$r->id] = true;
            $groups[$r->cat_id][] = ['first_name'=>$r->first_name, 'last_name'=>$r->last_name,
                'school'=>$r->club_name, 'category'=>$r->cat_name, 'status'=>$status,
                'seconds'=>$status === 'OK' ? $seconds : null];
        }
        $out = [];
        foreach ($groups as $group) {
            usort($group, fn($a,$b) => ($a['seconds'] ?? PHP_INT_MAX) <=> ($b['seconds'] ?? PHP_INT_MAX));
            $previous = $rank = null;
            foreach ($group as $i => $row) {
                $time = $row['seconds'];
                if ($time !== $previous) $rank = $i+1;
                $previous = $time;
                $out[] = $row + ['position'=>$time ? $rank : null, 'gap'=>$time ? $time-$group[0]['seconds'] : null];
            }
        }
        return $out;
    }
}

<?php

namespace App\Services;

use App\Support\ApiException;
use Illuminate\Database\Capsule\Manager as DB;
use Illuminate\Database\QueryException;

final class SchoolRaces
{
    public static function check(bool $ok, string $text, int $status = 422): void
    {
        if (!$ok) {
            throw new ApiException('school_rule', $text, $status);
        }
    }

    public static function number(mixed $n, int $max = 4294967295): int
    {
        self::check((is_int($n) || is_string($n)) && preg_match('/^[0-9]+$/D', (string)$n)
            && (int)$n > 0 && (int)$n <= $max, 'Geçerli bir pozitif sayı girin.');
        return (int)$n;
    }

    private static function text(array $body, string $key, int $max, bool $optional = false): string
    {
        $value = $body[$key] ?? '';
        self::check(is_string($value) && ($optional || trim($value) !== '') && mb_strlen($value) <= $max,
            'Alanları ve metin uzunluklarını kontrol edin.');
        return trim($value);
    }

    private static function date(array $body, string $field, bool $time = false): string
    {
        $s = self::text($body, $field, 19);
        $format = $time ? 'Y-m-d\TH:i' : 'Y-m-d';
        $date = \DateTimeImmutable::createFromFormat('!'.$format, $s, new \DateTimeZone('Europe/Istanbul'));
        self::check($date && $date->format($format) === $s && $date->format('Y') >= 1000, 'Geçersiz tarih veya saat.');
        return $date->format($time ? 'Y-m-d H:i:s' : 'Y-m-d');
    }

    public static function now(): string
    {
        return (new \DateTimeImmutable('now', new \DateTimeZone('Europe/Istanbul')))->format('Y-m-d H:i:s');
    }

    public static function open(object $event, string $now): bool
    {
        return $event->registration_mode === 'open' || ($event->registration_mode === 'auto'
            && $event->registration_start_at <= $now && $now < $event->registration_end_at);
    }

    public static function catalog(bool $admin): array
    {
        $now = self::now();
        $events = DB::table('school_events')->when(!$admin, fn($q) => $q->where('published', 1)
            ->where('starts_at', '>=', substr($now, 0, 10)))->orderBy('starts_at')->get();
        SchoolPublishing::links($events);
        $links = DB::table('school_event_categories')->whereIn('event_id', $events->pluck('id'))->get()->groupBy('event_id');
        foreach ($events as $event) {
            $event->registration_open = self::open($event, $now);
            $event->categories = $links->get($event->id, []);
        }
        return [
            'events' => $events,
            'categories' => DB::table('school_categories')->orderBy('name')->get(),
            'seasons' => DB::table('school_seasons')->orderByDesc('name')->get(),
        ];
    }

    public static function configure(string $kind, array $b): array
    {
        $id = empty($b['id']) ? null : self::number($b['id']);
        if ($kind === 'seasons') {
            $season = DB::table('school_seasons')->insertGetId(['name' => self::text($b, 'name', 60)]);
            if (!empty($b['copy_from'])) {
                $source = self::number($b['copy_from']);
                $categories = DB::table('school_categories')->where('season_id', $source)->get();
                self::check($categories->isNotEmpty(), 'Kaynak yılda kategori yok.');
                foreach ($categories as $category) {
                    // Doğum tarihleri yeni yılın talimatına göre kontrol edilmeden kayıt açılmaz.
                    unset($category->id);
                    $category->season_id = $season;
                    $category->active = 0;
                    DB::table('school_categories')->insert((array)$category);
                }
            }
            return ['id' => $season];
        }
        self::check(in_array($kind, ['categories','events'], true), 'İşlem bulunamadı.', 404);
        $season = self::number($b['season_id'] ?? null);
        self::check((bool) DB::table('school_seasons')->sharedLock()->find($season), 'Eğitim yılını seçin.');
        $table = 'school_'.$kind;
        if ($id) {
            $previous = DB::table($table)->lockForUpdate()->find($id);
            self::check($previous && $previous->season_id == $season, 'Geçersiz dönem veya kayıt.');
        }
        if ($kind === 'categories') {
            $row = [
                'season_id' => $season, 'name' => self::text($b,'name',100),
                'code' => self::text($b,'code',24), 'gender' => self::text($b,'gender',1),
                'born_from' => self::date($b,'born_from'), 'born_until' => self::date($b,'born_until'),
                'active' => ($b['active'] ?? false) === true,
            ];
            self::check(in_array($row['gender'], ['F','M']) && $row['born_from'] <= $row['born_until'],
                'Cinsiyet ve doğum tarihi aralığını kontrol edin.');
            if ($id && DB::table('school_registrations')->where('category_id', $id)->exists()) {
                foreach (['gender','born_from','born_until','code','name'] as $key) {
                    self::check($row[$key] === $previous->$key, 'Yarışma kaydı olan kategoriyi yalnızca pasife alabilir veya etkinleştirebilirsiniz.', 409);
                }
            }
        } else {
            $row = [
                'season_id' => $season, 'name' => self::text($b,'name',180),
                'description' => self::text($b,'description',8000,true),
                'location' => self::text($b,'location',200), 'maps_url' => self::text($b,'maps_url',1024,true),
                'starts_at' => self::date($b,'starts_at',true),
                'registration_start_at' => self::date($b,'registration_start_at',true),
                'registration_end_at' => self::date($b,'registration_end_at',true),
                'registration_mode' => self::text($b,'registration_mode',6),
                'participants_public' => ($b['participants_public'] ?? false) === true,
                'published' => ($b['published'] ?? false) === true,
            ];
            self::check(!$row['maps_url'] || (str_starts_with($row['maps_url'], 'https://')
                && filter_var($row['maps_url'], FILTER_VALIDATE_URL)), 'Konum için HTTPS bağlantısı girin.');
            self::check($row['registration_start_at'] < $row['registration_end_at']
                && in_array($row['registration_mode'], ['open','closed','auto']), 'Kayıt aralığını kontrol edin.');
        }
        if ($id) {
            DB::table($table)->where('id',$id)->update($row);
        } else {
            $id = DB::table($table)->insertGetId($row);
        }
        if ($kind === 'events') {
            self::limits($id, $season, $b['categories'] ?? []);
        }
        return ['id' => $id];
    }

    private static function limits(int $event, int $season, mixed $categories): void
    {
        self::check(is_array($categories) && count($categories) > 0, 'En az bir kategori seçin.');
        $counts = DB::table('school_registrations')->where('event_id',$event)
            ->selectRaw('category_id, school_id, COUNT(*) AS total')->groupBy('category_id','school_id')->get();
        $ids = [];
        foreach ($categories as $link) {
            $cat = self::number($link['category_id'] ?? null);
            $limit = $link['school_limit'] ?? null;
            $limit = $limit === null || $limit === '' ? null : self::number($limit,65535);
            self::check(!in_array($cat, $ids) && DB::table('school_categories')->where('season_id',$season)
                ->where('id',$cat)->exists(), 'Kategoriler döneme ait ve benzersiz olmalı.');
            self::check(!$limit || $counts->where('category_id',$cat)->max('total') <= $limit,
                'Kontenjan mevcut okul kayıtlarından az olamaz.',409);
            $ids[] = $cat;
            DB::table('school_event_categories')->updateOrInsert(['event_id'=>$event,'category_id'=>$cat],
                ['season_id'=>$season,'school_limit'=>$limit]);
        }
        self::check($counts->whereNotIn('category_id',$ids)->isEmpty(), 'Kayıtlı kategoriyi kaldıramazsınız.',409);
        DB::table('school_event_categories')->where('event_id',$event)->whereNotIn('category_id',$ids)->delete();
    }

    private static function eligible(int $category, string $gender, string $birth): void
    {
        $c = DB::table('school_categories')->sharedLock()->find($category);
        self::check($c && $c->active && $c->gender === $gender && $c->born_from <= $birth && $birth <= $c->born_until,
            'Kategori aktif değil veya doğum tarihi ve cinsiyete uygun değil.');
    }

    private static function log(int $actor, int $school, string $action, int $id): void
    {
        DB::table('school_audit_logs')->insert(['actor_id'=>$actor,'school_id'=>$school,'action'=>$action,'subject_id'=>$id]);
    }

    public static function athlete(int $actor, int $school, array $b, ?int $id, bool $remove): array
    {
        $pool = DB::table('school_athletes')->where('school_id',$school);
        if ($id) {
            self::check((bool)(clone $pool)->whereNull('archived_at')->lockForUpdate()->find($id), 'Sporcu bulunamadı.',404);
        }
        if ($remove) {
            $pool->where('id',$id)->update(['archived_at'=>self::now()]);
            self::log($actor,$school,'athlete.archive',$id);
            return ['id'=>$id];
        }
        $si = $b['si_chip_no'] ?? '';
        $row = [
            'school_id'=>$school, 'first_name'=>self::text($b,'first_name',100),
            'last_name'=>self::text($b,'last_name',100), 'license_no'=>self::text($b,'license_no',64),
            'gender'=>self::text($b,'gender',1), 'birth_date'=>self::date($b,'birth_date'),
            'category_id'=>self::number($b['category_id'] ?? null),
            'si_chip_no'=>$si === '' ? null : self::number($si),
        ];
        self::check($row['birth_date'] <= substr(self::now(),0,10), 'Doğum tarihi gelecekte olamaz.');
        self::eligible($row['category_id'],$row['gender'],$row['birth_date']);
        $existing = (clone $pool)->where('license_no',$row['license_no'])->lockForUpdate()->first();
        if ($existing && $existing->id != $id) {
            self::check(!$id && $existing->archived_at && $existing->birth_date === $row['birth_date'],
                'Bu lisans numarası okulda zaten kayıtlı.',409);
            $id = $existing->id;
        }
        $action = $id ? 'athlete.update' : 'athlete.create';
        if ($id) {
            $pool->where('id',$id)->update($row+['archived_at'=>null]);
        } else {
            $id = DB::table('school_athletes')->insertGetId($row);
        }
        self::log($actor,$school,$action,$id);
        return ['id'=>$id];
    }

    // Aynı yarışmanın kontenjanını değiştiren tüm işlemler önce yarışma satırını kilitler.
    public static function register(int $actor, int $school, int $eventId, array $b, bool $admin, bool $remove): array
    {
        $event = DB::table('school_events')->lockForUpdate()->find($eventId);
        $now = self::now();
        self::check($event && ($admin || ($event->published && $event->starts_at >= substr($now,0,10)
            && self::open($event, $now))), 'Yarışma kayda kapalı.',403);
        $entries = DB::table('school_registrations')->where('event_id',$eventId)->where('school_id',$school);
        if ($remove) {
            $id = self::number($b['registration_id'] ?? null);
            self::check(!DB::table('school_results')->where('registration_id',$id)->exists() &&
                $entries->where('id',$id)->delete() === 1, 'Kayıt bulunamadı veya sonucu yayımlanmış.',409);
            self::log($actor,$school,'registration.remove',$id);
            return ['removed'=>$id];
        }
        $ids = $b['athlete_ids'] ?? null;
        self::check(is_array($ids) && count($ids) && count($ids) <= 200, '1–200 sporcu seçin.');
        $results = [];
        foreach ($ids as $raw) {
            $id = self::number($raw);
            try {
                $athlete = DB::table('school_athletes')->where('school_id',$school)
                    ->whereNull('archived_at')->sharedLock()->find($id);
                self::check((bool)$athlete, 'Sporcu bulunamadı.');
                $cat = $athlete->category_id;
                $link = DB::table('school_event_categories')->where('event_id',$eventId)->where('category_id',$cat)->first();
                self::check((bool)$link, 'Kategori bu yarışmada yok. Sporcu bilgilerini güncelleyin.');
                self::eligible($cat, $athlete->gender, $athlete->birth_date);
                self::check(!(clone $entries)->where('athlete_id',$id)->exists(), 'Zaten kayıtlı.');
                self::check(!$link->school_limit || (clone $entries)->where('category_id',$cat)->count() < $link->school_limit,
                    'Okulun kategori kontenjanı dolu.');
                $snapshot = array_intersect_key((array)$athlete, array_flip([
                    'first_name','last_name','birth_date','gender','license_no','category_id','si_chip_no','school_id',
                ]));
                $reg = DB::table('school_registrations')->insertGetId($snapshot + [
                    'event_id'=>$eventId,'athlete_id'=>$id,'rental'=>$athlete->si_chip_no === null,
                ]);
            } catch (ApiException $e) {
                $results[] = ['id'=>$id,'error'=>$e->getMessage()];
                continue;
            } catch (QueryException $e) {
                if (($e->errorInfo[1] ?? 0) !== 1062) {
                    throw $e;
                }
                $results[] = ['id'=>$id,'error'=>'Sporcu, lisans veya SI numarası yarışmada zaten kayıtlı.'];
                continue;
            }
            self::log($actor,$school,'registration.add',$reg);
            $results[] = ['id'=>$id,'registration_id'=>$reg];
        }
        return ['results'=>$results];
    }
}

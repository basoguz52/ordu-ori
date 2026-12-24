<?php

namespace App\Services;

use Illuminate\Database\Capsule\Manager as DB;

final class SchoolPublishing
{
    public const TYPES = ['bulletin','preliminary_start','start','live','official','official_pdf'];
    public const LIMIT = 2097152;

    private static function files(int $id, string $kind)
    {
        SchoolRaces::check(in_array($kind, self::TYPES, true), 'Geçersiz yayın.');
        return DB::table('school_event_files')->where('event_id', $id)->where('storage_key', "school/$id/$kind");
    }

    public static function links($events): void
    {
        $files = DB::table('school_event_files')->whereIn('event_id', $events->pluck('id'))
            ->whereNotNull('published_at')->get(['event_id','storage_key','published_at'])->groupBy('event_id');
        foreach ($events as $event) {
            $event->publications = [];
            foreach ($files->get($event->id, []) as $file) {
                $type = basename($file->storage_key);
                if (in_array($type, self::TYPES, true) && ($type !== 'live' || $event->live_enabled)) {
                    $event->publications[$type] = $file->published_at;
                }
            }
        }
    }

    public static function read(int $event, string $kind): array
    {
        $race = DB::table('school_events')->where('published', 1)->sharedLock()->find($event);
        SchoolRaces::check($race && ($kind !== 'live' || $race->live_enabled), 'Yayın bulunamadı.', 404);
        $file = self::files($event, $kind)->whereNotNull('published_at')->first();
        SchoolRaces::check((bool)$file, 'Yayın bulunamadı.', 404);
        if (in_array($kind, ['live','official'], true)) {
            return ['name'=>$race->name, 'updated'=>$file->published_at, 'entries'=>json_decode($file->payload, true)];
        }
        return ['pdf'=>$file->payload];
    }

    // Caller locks the event before changing a publication.
    public static function publish(int $id, string $type, string $raw, bool $csv = false): void
    {
        $files = self::files($id, $type);
        SchoolRaces::check(strlen($raw) > 0 && strlen($raw) <= self::LIMIT, 'En fazla 2 MB dosya seçin.');
        $hash = hash('sha256', $raw);
        if (in_array($type, ['live','official'], true)) {
            $payload = json_encode(SchoolStandings::parse($id, $raw, $csv), JSON_THROW_ON_ERROR | JSON_UNESCAPED_UNICODE);
        } else {
            SchoolRaces::check(str_starts_with($raw, '%PDF-') && str_ends_with(rtrim($raw), '%%EOF')
                && (new \finfo(FILEINFO_MIME_TYPE))->buffer($raw) === 'application/pdf', 'Geçerli bir PDF seçin.');
            $payload = $raw;
        }
        $files->delete();
        DB::table('school_event_files')->insert(['event_id'=>$id, 'kind'=>$type === 'official_pdf' ? 'official' : $type,
            'storage_key'=>"school/$id/$type", 'source_hash'=>$hash, 'payload'=>$payload, 'published_at'=>SchoolRaces::now()]);
        if ($type === 'live') DB::table('school_events')->where('id',$id)->update(['live_enabled'=>1]);
    }

    public static function sync(int $event, string $path): void
    {
        DB::connection()->transaction(function () use ($event,$path) {
            $race = DB::table('school_events')->lockForUpdate()->find($event);
            if (!$race || !$race->ftp_enabled || is_link($path) || !is_file($path)) return;
            $raw = file_get_contents($path, false, null, 0, self::LIMIT+1);
            SchoolRaces::check(is_string($raw), 'Dosya okunamadı.');
            if (hash('sha256', $raw) === self::files($event, 'live')->value('source_hash')) return;
            self::publish($event, 'live', $raw);
        });
    }

    public static function change(int $id, string $type, array $body): array
    {
        $event = DB::table('school_events')->lockForUpdate()->find($id);
        SchoolRaces::check((bool)$event, 'Yarışma bulunamadı.', 404);
        if ($type === 'ftp') {
            $enabled = ($body['enabled'] ?? false) === true;
            DB::table('school_events')->where('id',$id)->update(['ftp_enabled'=>$enabled]);
            return ['enabled'=>$enabled];
        }
        if (($body['remove'] ?? false) === true) {
            self::files($id, $type)->delete();
            if ($type === 'live') {
                DB::table('school_events')->where('id',$id)->update(['live_enabled'=>0,'ftp_enabled'=>0]);
            }
        } else {
            $file = $_FILES['file'] ?? [];
            SchoolRaces::check(($file['error'] ?? -1) === UPLOAD_ERR_OK && $file['size'] <= self::LIMIT
                && is_uploaded_file($file['tmp_name']), 'En fazla 2 MB dosya seçin.');
            if (!in_array($type, ['live','official'], true)) {
                SchoolRaces::check(($_POST['reviewed'] ?? '') === 'yes', 'PDF içeriğini kontrol edin.');
            }
            self::publish($id, $type, file_get_contents($file['tmp_name']),
                strtolower(pathinfo($file['name'], PATHINFO_EXTENSION)) === 'csv');
            if ($type === 'live') DB::table('school_events')->where('id',$id)->update(['ftp_enabled'=>0]);
        }
        return ['saved'=>true];
    }

    public static function announcement(array $body): array
    {
        $id = isset($body['id']) ? SchoolRaces::number($body['id']) : null;
        $query = DB::table('school_announcements');
        if ($id) {
            SchoolRaces::check((bool)$query->lockForUpdate()->find($id), 'Duyuru bulunamadı.', 404);
            if (($body['remove'] ?? false) === true) {
                $query->where('id',$id)->delete();
                return ['removed'=>$id];
            }
        }
        $row = ['event_id'=>empty($body['event_id']) ? null : SchoolRaces::number($body['event_id']),
            'published_at'=>($body['published'] ?? false) === true ? SchoolRaces::now() : null];
        SchoolRaces::check(!$row['event_id'] || DB::table('school_events')->where('id',$row['event_id'])->exists(),
            'Yarışma bulunamadı.');
        foreach (['title'=>180,'body'=>8000] as $key=>$max) {
            $text = $body[$key] ?? null;
            SchoolRaces::check(is_string($text) && trim($text) !== '' && mb_strlen($text) <= $max, 'Başlık ve metni kontrol edin.');
            $row[$key] = trim($text);
        }
        if ($id) $query->where('id',$id)->update($row);
        else $id = $query->insertGetId($row);
        return ['id'=>$id];
    }
}

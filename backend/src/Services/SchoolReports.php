<?php

namespace App\Services;

use Illuminate\Database\Capsule\Manager as DB;

final class SchoolReports
{
    private static function entries(int $event)
    {
        return DB::table('school_registrations as r')
            ->join('schools as s', 's.id', '=', 'r.school_id')
            ->join('school_categories as c', 'c.id', '=', 'r.category_id')
            ->where('r.event_id', $event)
            ->orderBy('s.name')->orderBy('c.name')->orderBy('r.last_name')
            ->orderBy('r.first_name')->orderBy('r.id');
    }

    public static function participants(int $event): array
    {
        $race = DB::table('school_events')->where('published', 1)->where('participants_public', 1)
            ->sharedLock()->find($event);
        SchoolRaces::check((bool)$race, 'Liste yayında değil.', 404);
        return ['name' => $race->name, 'entries' => self::entries($event)
            ->get(['r.first_name', 'r.last_name', 's.name as school', 'c.name as category'])];
    }

    public static function rows(int $event)
    {
        SchoolRaces::check(DB::table('school_events')->where('id', $event)->exists(), 'Yarışma bulunamadı.', 404);
        return self::entries($event)->join('school_districts as d', 'd.id', '=', 's.district_id')
            ->get(['r.id', 'r.athlete_id', 'r.first_name', 'r.last_name', 'r.gender',
                DB::raw('YEAR(r.birth_date) as birth_year'), 'r.si_chip_no', 'r.rental',
                'r.school_id as club_id', 's.name as club_name', 'd.name as club_code',
                'r.category_id as cat_id', 'c.name as cat_name', 'c.code as cat_code']);
    }

    public static function report(int $event): array
    {
        $rows = self::rows($event);
        $contacts = DB::table('school_teachers as t')->join('users as u', 'u.id', '=', 't.user_id')
            ->join('schools as s', 's.id', '=', 't.school_id')->where('s.active', 1)
            ->where('t.status', 'approved')->where('u.status', 'active')
            ->whereIn('s.id', $rows->pluck('club_id')->unique())->orderBy('s.name')
            ->get(['s.id as club_id', 's.name as school', 'u.full_name', 'u.phone_number', 'u.email']);
        return ['entries' => $rows, 'contacts' => $contacts];
    }

    // Caller holds a transaction. Use the same lock order as registration.
    public static function assign(int $event, int $actor, mixed $changes): array
    {
        SchoolRaces::check(is_array($changes) && array_is_list($changes) && count($changes) > 0,
            'SI değişikliklerini seçin.');
        SchoolRaces::check((bool)DB::table('school_events')->lockForUpdate()->find($event), 'Yarışma bulunamadı.', 404);
        $query = DB::table('school_registrations')->where('event_id', $event);
        $rows = (clone $query)->lockForUpdate()->get(['id','school_id','si_chip_no','rental'])->keyBy('id');
        $updates = [];
        foreach ($changes as $change) {
            $id = SchoolRaces::number($change['id'] ?? null);
            SchoolRaces::check(isset($rows[$id]) && !isset($updates[$id]), 'Geçersiz veya yinelenen kayıt.', 409);
            $row = $rows[$id];
            SchoolRaces::check(array_key_exists('previous', $change) && $change['previous'] === $row->si_chip_no,
                'SI değişti. Listeyi yenileyin.', 409);
            SchoolRaces::check(array_key_exists('si_chip_no', $change), 'SI alanı eksik.');
            $chip = $change['si_chip_no'];
            $row->si_chip_no = $chip === null ? null : SchoolRaces::number($chip);
            $updates[$id] = ['si_chip_no' => $row->si_chip_no, 'rental' => $chip === null || $row->rental];
        }
        $chips = $rows->pluck('si_chip_no')->filter();
        SchoolRaces::check($chips->unique()->count() === $chips->count(), 'Aynı SI iki sporcuya atanamaz.', 409);
        SchoolRaces::check(!DB::table('school_results')->whereIn('registration_id', array_keys($updates))->exists(),
            'Sonucu olan kaydın SI numarası değiştirilemez.', 409);

        // Release only the edited chips so two runners can swap in one commit.
        (clone $query)->whereIn('id', array_keys($updates))->update(['si_chip_no' => null]);
        foreach ($updates as $id => $fields) {
            (clone $query)->where('id', $id)->update($fields);
            DB::table('school_audit_logs')->insert(['actor_id' => $actor, 'school_id' => $rows[$id]->school_id,
                'action' => 'si_update', 'subject_id' => $id]);
        }
        return self::report($event);
    }
}

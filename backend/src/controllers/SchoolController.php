<?php

use App\Services\SchoolAccess;
use App\Services\SchoolReports;
use App\Services\SchoolPublishing;
use App\Services\SchoolRaces;
use App\Support\ApiException;
use Illuminate\Database\Capsule\Manager as DB;
use Illuminate\Database\QueryException;

final class SchoolController
{
    private static function respond(callable $action, int $status = 200): void
    {
        try {
            Response::json($action(), $status);
        } catch (ApiException $e) {
            Response::error($e->errorCode, $e->getMessage(), $e->status);
        } catch (QueryException $e) {
            if (($e->errorInfo[1] ?? null) === 1062) {
                Response::error('conflict', 'Kayıt zaten var. Okul bağlantısını veya benzersiz alanları kontrol edin.', 409);
                return;
            }
            error_log('School database error: ' . $e->getCode());
            Response::error('database_error', 'İşlem tamamlanamadı.', 500);
        }
    }

    private static function id(mixed $value): int
    {
        if ((!is_int($value) && !is_string($value)) ||
            !filter_var($value, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]])) {
            throw new ApiException('validation_error', 'Geçerli bir kimlik gerekli.', 422);
        }
        return (int) $value;
    }

    public static function news(Request $req): void
    {
        Auth::requireAdmin();
        self::respond(fn() => $req->method === 'GET'
            ? DB::table('school_announcements')->orderByDesc('id')->get()
            : DB::connection()->transaction(fn() => SchoolPublishing::announcement($req->json ?? [])));
    }

    public static function publish(Request $req, array $params): void
    {
        Auth::requireAdmin();
        self::respond(fn() => DB::connection()->transaction(fn() =>
            SchoolPublishing::change(self::id($params['event']), $params['type'], $req->json ?? [])));
    }

    public static function publication(array $params): void
    {
        header('Cache-Control: no-store');
        self::respond(function () use ($params) {
            $id = self::id($params['event']);
            $file = DB::connection()->transaction(fn() => SchoolPublishing::read($id, $params['type']));
            if (isset($file['pdf'])) {
                header('Content-Type: application/pdf');
                header('X-Content-Type-Options: nosniff');
                header('Content-Security-Policy: sandbox');
                header('Content-Disposition: attachment; filename="okul-'.$id.'-'.$params['type'].'.pdf"');
                echo $file['pdf'];
                exit;
            }
            return $file;
        });
    }

    public static function participants(array $params): void
    {
        header('Cache-Control: no-store');
        self::respond(fn() => DB::connection()->transaction(fn() =>
            SchoolReports::participants(self::id($params['event']))));
    }

    public static function report(Request $req, array $params, bool $csv = false): void
    {
        $admin = Auth::requireAdmin();
        header('Cache-Control: no-store');
        self::respond(function () use ($admin, $req, $params, $csv) {
            $id = self::id($params['event']);
            if ($csv) {
                EventController::schoolCsv($id, SchoolReports::rows($id));
            }
            return DB::connection()->transaction(fn() => $req->method === 'PUT'
                ? SchoolReports::assign($id, $admin->id, $req->json['changes'] ?? null)
                : SchoolReports::report($id), 3);
        });
    }

    public static function configure(Request $req, array $params): void
    {
        Auth::requireAdmin();
        self::respond(fn() => DB::connection()->transaction(fn() =>
            SchoolRaces::configure($params['kind'], $req->json ?? []), 3));
    }

    public static function panel(Request $req): void
    {
        $user = Auth::requireUser();
        self::respond(function () use ($user, $req) {
            $admin = (bool)$user->is_admin;
            $school = $admin ? (int)($req->query['school_id'] ?? 0) : SchoolAccess::requireSchool($user->id);
            $data = SchoolRaces::catalog($admin);
            $data['athletes'] = DB::table('school_athletes')->where('school_id',$school)
                ->whereNull('archived_at')->orderBy('last_name')->get();
            $data['entries'] = DB::table('school_registrations')->where('school_id',$school)
                ->whereIn('event_id',$data['events']->pluck('id'))->orderBy('last_name')->get();
            return $data;
        });
    }

    public static function changeRoster(Request $req, array $params): void
    {
        $user = Auth::requireUser();
        self::respond(fn() => DB::connection()->transaction(function () use ($req,$params,$user) {
            $b = $req->json ?? [];
            if ($user->is_admin) {
                $school = self::id($b['school_id'] ?? null);
                SchoolRaces::check((bool)DB::table('schools')->where('active',1)->sharedLock()->find($school), 'Okul seçin.');
            } else {
                // Yetki devri kayıt tamamlanana kadar beklesin.
                $school = DB::table('school_teachers as t')->join('schools as s','s.id','=','t.school_id')
                    ->where('t.user_id',$user->id)->where('t.status','approved')->where('s.active',1)
                    ->sharedLock()->value('s.id');
                SchoolRaces::check((bool)$school,'Aktif okul yetkisi gerekli.',403);
            }
            $remove = $req->method === 'DELETE';
            if (isset($params['event'])) {
                return SchoolRaces::register($user->id,$school,self::id($params['event']),$b,$user->is_admin,$remove);
            }
            return SchoolRaces::athlete($user->id,$school,$b,isset($params['id']) ? self::id($params['id']) : null,$remove);
        }, 3));
    }

    public static function home(): void
    {
        self::respond(function () {
            $now = new DateTimeImmutable('now', new DateTimeZone('Europe/Istanbul'));
            $local = $now->format('Y-m-d H:i:s');
            $events = DB::table('school_events as e')
                ->join('school_seasons as s', 's.id', '=', 'e.season_id')
                ->where('e.published', 1)
                ->orderByRaw('e.starts_at < ?', [$now->format('Y-m-d')])
                ->orderByRaw('ABS(TIMESTAMPDIFF(SECOND, ?, e.starts_at))', [$local])
                ->get(['e.id', 'e.name', 'e.description', 'e.location', 'e.maps_url', 's.name as season',
                    'e.starts_at', 'e.registration_start_at', 'e.registration_end_at',
                    'e.registration_mode', 'e.live_enabled', 'e.participants_public']);
            foreach ($events as $event) {
                $event->registration_open = SchoolRaces::open($event, $local);
            }
            SchoolPublishing::links($events);
            $news = DB::table('school_announcements as a')
                ->leftJoin('school_events as e', 'e.id', '=', 'a.event_id')
                ->where(fn($q) => $q->whereNull('a.event_id')->orWhere('e.published', 1))
                ->where('a.published_at', '<=', $local)
                ->orderByDesc('a.published_at')
                ->get(['a.id', 'a.title', 'a.body', 'a.published_at']);
            return ['events' => $events, 'news' => $news];
        });
    }

    public static function directory(): void
    {
        self::respond(fn() => [
            'districts' => DB::table('school_districts')->orderBy('id')->get(),
            'schools' => DB::table('schools')->where('active', 1)->orderBy('name')
                ->get(['id', 'district_id', 'name']),
        ]);
    }

    public static function register(Request $req): void
    {
        self::respond(fn() => [
            'application_id' => SchoolAccess::register($req->json ?? [], self::id($req->json['school_id'] ?? null)),
            'status' => 'pending',
        ], 201);
    }

    public static function me(): void
    {
        $user = Auth::requireUser();
        self::respond(fn() => [
            'user' => $user->only(['id', 'full_name', 'email', 'phone_number', 'is_admin']),
            'membership' => SchoolAccess::membership($user->id),
        ]);
    }

    public static function apply(Request $req): void
    {
        $user = Auth::requireUser();
        self::respond(fn() => [
            'application_id' => SchoolAccess::apply($user->id, self::id($req->json['school_id'] ?? null)),
            'status' => 'pending',
        ], 201);
    }

    public static function athletes(): void
    {
        $user = Auth::requireUser();
        self::respond(fn() => [
            'items' => DB::table('school_athletes')
                ->where('school_id', SchoolAccess::requireSchool($user->id))
                ->whereNull('archived_at')->orderBy('last_name')
                ->get(['id', 'first_name', 'last_name', 'gender', 'birth_date', 'category_id', 'license_no', 'si_chip_no']),
        ]);
    }

    public static function createSchool(Request $req): void
    {
        Auth::requireAdmin();
        self::respond(function () use ($req) {
            $district = self::id($req->json['district_id'] ?? null);
            $name = $req->json['name'] ?? null;
            if (!is_string($name) || trim($name) === '' || mb_strlen($name) > 180 ||
                !DB::table('school_districts')->find($district)) {
                throw new ApiException('validation_error', 'İlçe ve okul adını kontrol edin.', 422);
            }
            return ['id' => DB::table('schools')->insertGetId(['district_id' => $district, 'name' => trim($name)])];
        }, 201);
    }

    public static function teachers(): void
    {
        Auth::requireAdmin();
        self::respond(fn() => [
            'items' => DB::table('school_teachers as t')
                ->join('users as u', 'u.id', '=', 't.user_id')->join('schools as s', 's.id', '=', 't.school_id')
                ->orderByDesc('t.updated_at')
                ->get(['t.id', 't.user_id', 't.school_id', 't.status', 's.name as school_name',
                    'u.full_name', 'u.email', 'u.phone_number']),
        ]);
    }

    public static function decide(Request $req, array $params): void
    {
        $admin = Auth::requireAdmin();
        self::respond(function () use ($admin, $req, $params) {
            $status = $req->json['status'] ?? null;
            if (!in_array($status, ['approved', 'suspended', 'rejected'], true)) {
                throw new ApiException('validation_error', 'Geçersiz başvuru durumu.', 422);
            }
            SchoolAccess::decide($admin->id, self::id($params['id']), $status);
            return ['status' => $status];
        });
    }
}

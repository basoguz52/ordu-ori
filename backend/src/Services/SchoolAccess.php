<?php

namespace App\Services;

use App\Models\User;
use App\Support\ApiException;
use Illuminate\Database\Capsule\Manager as DB;

final class SchoolAccess
{
    public static function register(array $input, int $schoolId): int
    {
        foreach (['email', 'full_name', 'password', 'phone_number'] as $key) {
            if (!is_string($input[$key] ?? null)) {
                throw new ApiException('validation_error', 'Kayıt alanlarını doldurun.', 422);
            }
        }
        $email = strtolower(trim($input['email']));
        $full = trim($input['full_name']);
        $password = $input['password'];
        $phone = preg_replace('/[() -]/', '', trim($input['phone_number']));
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 190 ||
            $full === '' || mb_strlen($full) > 100 ||
            !preg_match('/^(?:\+90|0)?[2-5]\d{9}$/D', $phone) ||
            strlen($password) < 8 || strlen($password) > 72 ||
            $password !== ($input['password_confirm'] ?? null)) {
            throw new ApiException('validation_error', 'Ad, e-posta, telefon ve şifre tekrarını kontrol edin.', 422);
        }
        if (User::where('email', $email)->exists()) {
            throw new ApiException('email_taken', 'Mevcut hesabınızla giriş yapın.', 409);
        }

        return DB::connection()->transaction(function () use ($email, $full, $phone, $password, $schoolId) {
            $user = new User();
            $user->email = $email;
            $user->full_name = $full;
            $user->phone_number = $phone;
            $user->password_hash = password_hash($password, PASSWORD_DEFAULT);
            $user->status = 'active';
            $user->school_only = true;
            $user->is_admin = $user->is_referee = $user->is_club_manager = false;
            $user->save();
            return self::apply($user->id, $schoolId);
        });
    }

    private static function checkSchool(int $schoolId): void
    {
        if (!DB::table('schools')->where('active', 1)->lockForUpdate()->find($schoolId)) {
            throw new ApiException('school_unavailable', 'Aktif okul bulunamadı.', 422);
        }
    }

    public static function apply(int $userId, int $schoolId): int
    {
        return DB::connection()->transaction(function () use ($userId, $schoolId) {
            DB::table('users')->lockForUpdate()->find($userId);
            $table = DB::table('school_teachers')->where('user_id', $userId);
            $old = $table->lockForUpdate()->first();
            if ($old && $old->status !== 'rejected') {
                throw new ApiException('existing_application', 'Mevcut okul bağlantınız var.', 409);
            }
            self::checkSchool($schoolId);
            // Yeni başvuruya yeni kimlik ver. Eski onay isteği yeni okula uygulanmasın.
            if ($old) {
                $table->delete();
            }
            $id = DB::table('school_teachers')->insertGetId(['user_id' => $userId, 'school_id' => $schoolId]);
            self::audit($userId, $schoolId, 'apply', $userId);
            return $id;
        });
    }

    public static function decide(int $actor, int $id, string $status): void
    {
        DB::connection()->transaction(function () use ($actor, $id, $status) {
            $row = DB::table('school_teachers')->lockForUpdate()->find($id);
            if (!$row) {
                throw new ApiException('not_found', 'Başvuru bulunamadı.', 404);
            }
            $allowed = match ($row->status) {
                'pending' => ['approved', 'rejected'],
                'approved' => ['suspended'],
                'suspended' => ['approved', 'rejected'],
                default => [],
            };
            if (!in_array($status, $allowed, true)) {
                throw new ApiException('invalid_transition', 'Başvuru durumu değişti. Listeyi yenileyin.', 409);
            }
            if ($status === 'approved') {
                self::checkSchool($row->school_id);
                if (!DB::table('users')->where('status', 'active')->find($row->user_id)) {
                    throw new ApiException('inactive_user', 'Hesap aktif değil.', 409);
                }
            }
            // Eşzamanlı onaylarda son güvence approved_school_id benzersiz indeksidir.
            DB::table('school_teachers')->where('id', $id)->update(['status' => $status]);
            self::audit($actor, $row->school_id, $status, $row->user_id);
        });
    }

    private static function audit(int $actor, int $school, string $action, int $user): void
    {
        DB::table('school_audit_logs')->insert([
            'actor_id' => $actor, 'school_id' => $school,
            'action' => $action, 'subject_id' => $user,
        ]);
    }

    public static function membership(int $userId): ?object
    {
        return DB::table('school_teachers as t')->join('schools as s', 's.id', '=', 't.school_id')
            ->where('t.user_id', $userId)->first(['t.id', 't.status', 't.school_id', 's.name', 's.active']);
    }

    public static function requireSchool(int $userId): int
    {
        $link = self::membership($userId);
        if (!$link || !$link->active || $link->status !== 'approved') {
            throw new ApiException('school_forbidden', 'Aktif okul yetkisi gerekli.', 403);
        }
        return (int) $link->school_id;
    }
}

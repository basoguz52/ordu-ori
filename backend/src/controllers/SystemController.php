<?php

use App\Services\MigrationRunner;
use App\Support\ApiException;

/**
 * Sistem uçları — yalnızca deploy iş akışı (GitHub Actions) içindir, oturum/cookie kullanmaz.
 *
 *  GET  /api/system/migrations            → uygulanmış son numara + bekleyen SQL dosyaları
 *  POST /api/system/migrations {up_to: N} → bekleyenlerden N'e kadar olanları sırayla çalıştırır
 *
 * Kimlik: `X-Migrate-Token` başlığı = .env MIGRATE_TOKEN (en az 32 karakter). Token tanımlı değilse
 * uç nokta yokmuş gibi 404 döner (varsayılan kapalı). İstekte SQL kabul edilmez; yalnızca sunucudaki
 * backend/database/migrations/NNN_*.sql dosyaları çalışır.
 */
final class SystemController
{
  private const MIN_TOKEN_LENGTH = 32;

  public static function migrationStatus(Request $req): void
  {
    if (!self::authorize($req)) return;
    try {
      Response::json(self::runner()->status());
    } catch (ApiException $e) {
      Response::error($e->errorCode, $e->getMessage(), $e->status);
    }
  }

  public static function runMigrations(Request $req): void
  {
    if (!self::authorize($req)) return;

    $upTo = ($req->json ?? [])['up_to'] ?? null;
    if (!is_int($upTo) || $upTo < 1) {
      Response::error('validation_error', 'up_to (pozitif tam sayı) gerekli.', 422);
      return;
    }

    try {
      $runner = self::runner();
      $ran = $runner->run($upTo);
      $status = $runner->status();
      error_log('[MIGRATE] uygulandı: ' . json_encode(array_column($ran, 'name')));
      Response::json(['ran' => $ran] + $status);
    } catch (ApiException $e) {
      error_log('[MIGRATE] hata: ' . $e->getMessage());
      Response::error($e->errorCode, $e->getMessage(), $e->status);
    }
  }

  private static function runner(): MigrationRunner
  {
    return new MigrationRunner(Db::pdo(), dirname(__DIR__, 2) . '/database/migrations');
  }

  /** Token yoksa/yanlışsa yanıtı kendisi yollar ve false döner. */
  private static function authorize(Request $req): bool
  {
    header('Cache-Control: no-store');

    $expected = (string)(env('MIGRATE_TOKEN', '') ?? '');
    if (strlen($expected) < self::MIN_TOKEN_LENGTH) {
      Response::error('not_found', 'Route not found', 404); // kapalı: varlığını belli etme
      return false;
    }
    $sent = (string)($req->headers['x-migrate-token'] ?? '');
    if ($sent === '' || !hash_equals($expected, $sent)) {
      Response::error('forbidden', 'Invalid migrate token', 403);
      return false;
    }
    return true;
  }
}

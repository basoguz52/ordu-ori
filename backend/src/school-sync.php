<?php
use App\Services\SchoolPublishing;
use Illuminate\Database\Capsule\Manager as DB;

if (PHP_SAPI !== 'cli') exit;
require __DIR__.'/core/bootstrap.php';
$root = env('SCHOOL_INBOX_DIR');
if (!$root || !is_dir($root)) {
    fwrite(STDERR, "SCHOOL_INBOX_DIR tanımlanmalı.\n");
    exit(1);
}
$failed = false;
foreach (DB::table('school_events')->where('ftp_enabled',1)->pluck('id') as $event) {
    try {
        SchoolPublishing::sync($event, "$root/$event/live.html");
    } catch (Throwable $e) {
        $failed = true;
        fwrite(STDERR, "Yarışma $event için canlı aktarım başarısız.\n");
    }
}
exit($failed ? 1 : 0);

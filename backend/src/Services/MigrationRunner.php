<?php

namespace App\Services;

use App\Support\ApiException;

/**
 * Sunucudaki migration dosyalarını (backend/database/migrations/NNN_*.sql) `schema_migrations`
 * tablosuyla karşılaştırır ve bekleyenleri sırayla çalıştırır.
 *
 * Güvenlik: Dışarıdan SQL ALINMAZ; yalnızca bu klasördeki dosyalar, numara sırasıyla çalışır.
 * Tüm migration'lar tekrar çalıştırılabilir yazılır (IF NOT EXISTS vb.), bu yüzden yarıda kalan bir
 * dosya düzeltilip yeniden çalıştırılabilir (MariaDB'de DDL geri alınamaz).
 */
final class MigrationRunner
{
    private const FILE_PATTERN = '/^(\d{3})_[A-Za-z0-9_]+\.sql$/';
    private const LOCK_NAME = 'orduoryantiring_migrations';

    public function __construct(private \PDO $pdo, private string $dir)
    {
    }

    /** @return array<int,string> numara => dosya adı (sıralı) */
    public function files(): array
    {
        $out = [];
        foreach (scandir($this->dir) ?: [] as $f) {
            if (preg_match(self::FILE_PATTERN, $f, $m)) {
                $out[(int)$m[1]] = $f;
            }
        }
        ksort($out);
        return $out;
    }

    /**
     * @return array<int,string> numara => applied_at
     * @throws ApiException tablo yoksa (016 henüz elle çalıştırılmamış)
     */
    public function applied(): array
    {
        try {
            $rows = $this->pdo->query('SELECT number, applied_at FROM schema_migrations')->fetchAll();
        } catch (\PDOException $e) {
            throw new ApiException(
                'schema_migrations_missing',
                "schema_migrations tablosu yok: 016_schema_migrations.sql phpMyAdmin'de bir kez elle çalıştırılmalı.",
                409
            );
        }
        $out = [];
        foreach ($rows as $r) {
            $out[(int)$r['number']] = (string)$r['applied_at'];
        }
        return $out;
    }

    /** @return array{applied_max:int, files_max:int, pending: list<array{number:int,name:string}>} */
    public function status(): array
    {
        $files = $this->files();
        $applied = $this->applied();
        $pending = [];
        foreach ($files as $n => $name) {
            if (!isset($applied[$n])) {
                $pending[] = ['number' => $n, 'name' => $name];
            }
        }
        return [
            'applied_max' => $applied ? max(array_keys($applied)) : 0,
            'files_max'   => $files ? max(array_keys($files)) : 0,
            'pending'     => $pending,
        ];
    }

    /**
     * Bekleyen migration'lardan numarası <= $upTo olanları sırayla çalıştırır.
     *
     * @return list<array{number:int,name:string,statements:int}>
     * @throws ApiException
     */
    public function run(int $upTo): array
    {
        $got = (int)$this->pdo->query("SELECT GET_LOCK('" . self::LOCK_NAME . "', 10)")->fetchColumn();
        if ($got !== 1) {
            throw new ApiException('migration_locked', 'Başka bir migration çalışıyor, sonra tekrar deneyin.', 409);
        }

        try {
            $done = [];
            foreach ($this->status()['pending'] as $p) {
                if ($p['number'] > $upTo) {
                    break;
                }
                $sql = file_get_contents($this->dir . '/' . $p['name']);
                if ($sql === false) {
                    throw new ApiException('migration_unreadable', "{$p['name']} okunamadı.", 500);
                }
                $statements = self::splitSql($sql);
                foreach ($statements as $i => $stmt) {
                    try {
                        $this->pdo->exec($stmt);
                    } catch (\PDOException $e) {
                        throw new ApiException(
                            'migration_failed',
                            sprintf('%s, %d. komut: %s', $p['name'], $i + 1, $e->getMessage()),
                            500
                        );
                    }
                }
                $this->pdo->prepare(
                    'INSERT INTO schema_migrations (number, name) VALUES (?, ?)
                     ON DUPLICATE KEY UPDATE name = VALUES(name), applied_at = NOW()'
                )->execute([$p['number'], $p['name']]);
                $done[] = ['number' => $p['number'], 'name' => $p['name'], 'statements' => count($statements)];
            }
            return $done;
        } finally {
            $this->pdo->query("SELECT RELEASE_LOCK('" . self::LOCK_NAME . "')");
        }
    }

    /**
     * SQL metnini tek tek komutlara böler: `-- `/`#` satır yorumları ve `/* *\/` blok yorumları atılır,
     * tırnak (' " `) içindeki noktalı virgüller bölmez.
     *
     * @return list<string>
     */
    public static function splitSql(string $sql): array
    {
        $out = [];
        $buf = '';
        $len = strlen($sql);
        $quote = null;

        for ($i = 0; $i < $len; $i++) {
            $c = $sql[$i];
            $next = $i + 1 < $len ? $sql[$i + 1] : '';

            if ($quote !== null) {
                $buf .= $c;
                if ($c === '\\' && $quote !== '`') {
                    $buf .= $next;
                    $i++;
                } elseif ($c === $quote) {
                    if ($next === $quote) { // '' kaçışı
                        $buf .= $next;
                        $i++;
                    } else {
                        $quote = null;
                    }
                }
                continue;
            }

            // Satır yorumu: "-- " (MySQL'de ardından boşluk/satır sonu gerekir) ya da "#"
            if (($c === '-' && $next === '-' && ($i + 2 >= $len || ctype_space($sql[$i + 2]))) || $c === '#') {
                $nl = strpos($sql, "\n", $i);
                $i = $nl === false ? $len : $nl;
                $buf .= "\n";
                continue;
            }
            if ($c === '/' && $next === '*') {
                $end = strpos($sql, '*/', $i + 2);
                $i = $end === false ? $len : $end + 1;
                $buf .= ' ';
                continue;
            }
            if ($c === "'" || $c === '"' || $c === '`') {
                $quote = $c;
                $buf .= $c;
                continue;
            }
            if ($c === ';') {
                $stmt = trim($buf);
                if ($stmt !== '') $out[] = $stmt;
                $buf = '';
                continue;
            }
            $buf .= $c;
        }

        $stmt = trim($buf);
        if ($stmt !== '') $out[] = $stmt;
        return $out;
    }
}

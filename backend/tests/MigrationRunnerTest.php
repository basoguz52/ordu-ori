<?php

namespace Tests;

use App\Services\MigrationRunner;
use PHPUnit\Framework\TestCase;

final class MigrationRunnerTest extends TestCase
{
    public function testYorumlarAtilirKomutlarBolunur(): void
    {
        $sql = "-- başlık yorumu; noktalı virgül burada bölmemeli\n"
             . "CREATE TABLE a (id int); # satır sonu yorumu\n"
             . "/* blok; yorum */ ALTER TABLE a ADD COLUMN b int;\n\n";
        $this->assertSame(
            ['CREATE TABLE a (id int)', 'ALTER TABLE a ADD COLUMN b int'],
            array_map(fn($s) => preg_replace('/\s+/', ' ', $s), MigrationRunner::splitSql($sql))
        );
    }

    public function testTirnakIcindekiNoktaliVirgulVeYorumIsaretiBolmez(): void
    {
        $sql = "INSERT INTO t VALUES ('a;b', \"c -- d\", 'e''f', 'g\\'h');\n"
             . "UPDATE `we;ird` SET x = '#değil yorum';";
        $out = MigrationRunner::splitSql($sql);
        $this->assertCount(2, $out);
        $this->assertSame("INSERT INTO t VALUES ('a;b', \"c -- d\", 'e''f', 'g\\'h')", $out[0]);
        $this->assertSame("UPDATE `we;ird` SET x = '#değil yorum'", $out[1]);
    }

    public function testIkiTireArdindanBoslukYoksaYorumDegil(): void
    {
        // MySQL'de "--" ancak ardından boşluk varsa yorumdur: 5--1 = 5 - (-1)
        $this->assertSame(['SELECT 5--1'], MigrationRunner::splitSql('SELECT 5--1;'));
    }

    public function testGercekMigrationDosyalariBolunebilir(): void
    {
        $dir = __DIR__ . '/../database/migrations';
        $files = glob($dir . '/[0-9][0-9][0-9]_*.sql');
        $this->assertNotEmpty($files);
        foreach ($files as $f) {
            $stmts = MigrationRunner::splitSql((string)file_get_contents($f));
            $this->assertNotEmpty($stmts, basename($f));
            foreach ($stmts as $s) {
                $this->assertMatchesRegularExpression(
                    '/^(CREATE|ALTER|INSERT|UPDATE|DROP|DELETE)\b/i',
                    $s,
                    basename($f) . ' içinde beklenmeyen komut başlangıcı'
                );
                $this->assertStringNotContainsString('--', preg_replace("/'[^']*'/", "''", $s), basename($f));
            }
        }
    }
}

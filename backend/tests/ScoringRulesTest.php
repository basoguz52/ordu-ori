<?php

namespace Tests;

use App\Services\ScoringRules;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

final class ScoringRulesTest extends TestCase
{
    /** @return array<string, array{?string, bool}> */
    public static function adlar(): array
    {
        return [
            'düz'                 => ['Yeni Başlayan', true],
            'büyük harf'          => ['YENİ BAŞLAYAN', true],
            'cinsiyetli'          => ['Yeni Başlayan Erkek', true],
            'ASCII'               => ['Yeni Baslayan', true],
            'ASCII büyük'         => ['YENI BASLAYAN K', true],
            'tireli'              => ['Yeni-Başlayan', true],
            'çift boşluk'         => ['Yeni  Başlayan', true],
            'önekli'              => ['H12 Yeni Başlayan', true],
            'normal kategori'     => ['Erkekler 21', false],
            'yalnız "yeni"'       => ['Yeni Sezon Kupası', false],
            'yalnız "başlayan"'   => ['Başlayanlar', false],
            'boş'                 => ['', false],
            'null'                => [null, false],
        ];
    }

    #[DataProvider('adlar')]
    public function testYeniBaslayanAdaGoreTaninir(?string $name, bool $expected): void
    {
        $this->assertSame($expected, ScoringRules::isUnscoredCategory($name));
    }
}

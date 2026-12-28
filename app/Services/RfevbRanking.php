<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

/**
 * Ranking de vóley playa de la RFEVB (masculino y femenino), guardado en
 * caché unas horas para no pedirlo en cada búsqueda.
 */
class RfevbRanking
{
    private const URLS = [
        'm' => 'https://intranet.rfevb.com/webservices/rfevbcom/vplaya/vp-ranking-masculino.php',
        'f' => 'https://intranet.rfevb.com/webservices/rfevbcom/vplaya/vp-ranking-femenino.php',
    ];

    private const HORAS_CACHE = 6;

    /**
     * Lista de un ranking: [['id', 'nombre', 'puntos', 'puesto', 'genero'], ...].
     * Si la RFEVB no responde devuelve [] (y no lo guarda en caché).
     */
    public function lista(string $genero): array
    {
        $clave = "rfevb.ranking.$genero";
        if ($guardada = Cache::get($clave)) {
            return $guardada;
        }

        try {
            $respuesta = Http::timeout(15)->get(self::URLS[$genero], ['fechaHasta' => date('Y-m-d'), 'buscar' => '']);
        } catch (\Throwable $e) {
            return [];
        }
        $datos = $respuesta->successful() ? $respuesta->json() : null;
        if (! is_array($datos) || ! $datos) {
            return [];
        }

        $lista = [];
        foreach (array_values($datos) as $i => $j) {
            if (empty($j['IdPersona'])) {
                continue;
            }
            $lista[] = [
                'id' => (int) $j['IdPersona'],
                'nombre' => trim($j['ApellidosNombre'] ?? ''),
                'puntos' => (int) round((float) ($j['PuntosSinFormato'] ?? str_replace(',', '', $j['Puntos'] ?? '0'))),
                'puesto' => $i + 1,
                'genero' => $genero,
            ];
        }
        Cache::put($clave, $lista, now()->addHours(self::HORAS_CACHE));

        return $lista;
    }

    /** Busca jugadores por nombre o apellidos en los dos rankings (sin tildes ni mayúsculas). */
    public function buscar(string $texto, int $max = 12): array
    {
        $palabras = array_filter(explode(' ', $this->normalizar($texto)));
        if (! $palabras) {
            return [];
        }

        $encontrados = [];
        foreach (array_keys(self::URLS) as $genero) {
            foreach ($this->lista($genero) as $j) {
                $nombre = $this->normalizar($j['nombre']);
                if (collect($palabras)->every(fn ($p) => str_contains($nombre, $p))) {
                    $encontrados[] = $j;
                }
            }
        }
        usort($encontrados, fn ($a, $b) => $b['puntos'] <=> $a['puntos']);

        return array_slice($encontrados, 0, $max);
    }

    /** La ficha de un jugador por su IdPersona, o null si no está en ningún ranking. */
    public function ficha(int $id, ?string $genero = null): ?array
    {
        $generos = $genero && isset(self::URLS[$genero]) ? [$genero] : array_keys(self::URLS);
        foreach ($generos as $g) {
            foreach ($this->lista($g) as $j) {
                if ($j['id'] === $id) {
                    return $j;
                }
            }
        }

        return null;
    }

    /**
     * Copia en el usuario los puntos y el puesto actuales de su ficha.
     * Devuelve false si no se pudo (la RFEVB no responde o ya no aparece).
     */
    public function actualizar(User $user): bool
    {
        if (! $user->rfevb_id) {
            return false;
        }
        $ficha = $this->ficha($user->rfevb_id, $user->rfevb_genero);
        if (! $ficha) {
            return false;
        }

        $user->forceFill([
            'rfevb_nombre' => $ficha['nombre'],
            'rfevb_genero' => $ficha['genero'],
            'rfevb_puntos' => $ficha['puntos'],
            'rfevb_puesto' => $ficha['puesto'],
            'rfevb_actualizado_at' => now(),
        ])->save();

        return true;
    }

    private function normalizar(string $s): string
    {
        return trim(preg_replace('/[^a-z0-9 ]+/', ' ', Str::lower(Str::ascii($s))));
    }
}

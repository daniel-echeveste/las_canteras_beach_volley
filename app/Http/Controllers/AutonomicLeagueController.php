<?php

namespace App\Http\Controllers;

use App\Models\LeagueSnapshot;
use App\Services\LeveradeLeagueService;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;

class AutonomicLeagueController extends Controller
{
    public function index(LeveradeLeagueService $service)
    {
        return Inertia::render('AutonomicLeague', $this->leagueData($service));
    }

    /** Los mismos datos en JSON, para los paneles de la experiencia 3D. */
    public function data(LeveradeLeagueService $service)
    {
        return response()->json($this->leagueData($service));
    }

    private function leagueData(LeveradeLeagueService $service): array
    {
        $season = config('league.season');

        // Si falta la tabla (no se ejecutó database/league_snapshots.sql) se
        // muestra la página vacía en lugar de un error 500.
        if (! Schema::hasTable('league_snapshots')) {
            report(new \RuntimeException('Falta la tabla league_snapshots: ejecuta database/league_snapshots.sql'));

            return ['season' => $season, 'leagues' => [], 'syncedAt' => null];
        }

        $snapshots = LeagueSnapshot::where('season', $season)->get()->keyBy('category');

        // Respaldo por si el servidor no tiene cron: si no hay datos o son
        // anteriores a la última sincronización diaria programada (01:00 hora
        // canaria), se sincroniza en esta visita. Como mucho una vez al día y
        // con bloqueo para no lanzar varias peticiones a la vez.
        // Cache::add solo devuelve true si no se ha intentado en la última hora,
        // así si Leverade falla no se reintenta en cada visita.
        if ($this->isStale($snapshots) && Cache::add('league-sync-attempt', true, now()->addHour())) {
            Cache::lock('league-sync', 120)->get(function () use ($service) {
                $service->syncAll();
            });

            $snapshots = LeagueSnapshot::where('season', $season)->get()->keyBy('category');
        }

        $leagues = [];
        $syncedAt = null;

        foreach (array_keys(config('league.categories')) as $category) {
            $snapshot = $snapshots->get($category);
            $leagues[$category] = $snapshot?->payload;

            if ($snapshot?->synced_at && (! $syncedAt || $snapshot->synced_at->gt($syncedAt))) {
                $syncedAt = $snapshot->synced_at;
            }
        }

        return [
            'season' => $season,
            'leagues' => $leagues,
            'syncedAt' => $syncedAt?->toIso8601String(),
        ];
    }

    private function isStale($snapshots): bool
    {
        if ($snapshots->count() < count(config('league.categories'))) {
            return true;
        }

        // Última hora de sincronización ya pasada: hoy a la 01:00, o ayer si
        // todavía no es la 01:00.
        [$h, $m] = array_map('intval', explode(':', config('league.sync_time', '01:00')));
        $lastRun = now(config('league.timezone'))->setTime($h, $m);

        if ($lastRun->isFuture()) {
            $lastRun->subDay();
        }

        $oldest = $snapshots->min(fn ($s) => $s->synced_at?->timestamp ?? 0);

        return $oldest < $lastRun->timestamp;
    }
}

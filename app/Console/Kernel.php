<?php

namespace App\Console;

use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Foundation\Console\Kernel as ConsoleKernel;

class Kernel extends ConsoleKernel
{
    /**
     * Define the application's command schedule.
     */
    protected function schedule(Schedule $schedule): void
    {
        // Liga 2ª División: una sincronización diaria con la API de Leverade
        // a la hora de config('league.sync_time') (hora canaria).
        $schedule->command('league:sync')
            ->dailyAt(config('league.sync_time'))
            ->timezone(config('league.timezone'))
            ->withoutOverlapping();

        // Puntos del ranking RFEVB de los jugadores federados que han enlazado su ficha
        $schedule->command('rfevb:puntos')
            ->dailyAt('06:30')
            ->timezone(config('league.timezone'))
            ->withoutOverlapping();
    }

    /**
     * Register the commands for the application.
     */
    protected function commands(): void
    {
        $this->load(__DIR__.'/Commands');

        require base_path('routes/console.php');
    }
}

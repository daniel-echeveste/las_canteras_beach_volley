<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Services\RfevbRanking;
use Illuminate\Console\Command;

/** Refresca los puntos RFEVB de los jugadores federados que han enlazado su ficha. */
class ActualizarPuntosRfevb extends Command
{
    protected $signature = 'rfevb:puntos';

    protected $description = 'Actualiza los puntos del ranking RFEVB de los usuarios federados';

    public function handle(RfevbRanking $ranking): int
    {
        $ok = 0;
        $fallos = 0;
        User::where('federado', true)->whereNotNull('rfevb_id')->each(function (User $u) use ($ranking, &$ok, &$fallos) {
            $ranking->actualizar($u) ? $ok++ : $fallos++;
        });
        $this->info("Actualizados: $ok · sin actualizar: $fallos");

        return self::SUCCESS;
    }
}

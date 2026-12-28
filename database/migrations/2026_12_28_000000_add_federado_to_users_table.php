<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Jugadores federados: si lo son y, opcionalmente, cuál es su ficha en el
 * ranking de la RFEVB (IdPersona) para enseñar sus puntos junto al nombre.
 * Los puntos se guardan aquí y se refrescan cada día (rfevb:puntos), así no
 * hay que llamar a la RFEVB en cada página.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->boolean('federado')->default(false)->after('personaje_publico');
            $table->unsignedInteger('rfevb_id')->nullable()->after('federado');
            $table->string('rfevb_nombre')->nullable()->after('rfevb_id');
            $table->string('rfevb_genero', 1)->nullable()->after('rfevb_nombre'); // m | f
            $table->unsignedInteger('rfevb_puntos')->nullable()->after('rfevb_genero');
            $table->unsignedInteger('rfevb_puesto')->nullable()->after('rfevb_puntos');
            $table->timestamp('rfevb_actualizado_at')->nullable()->after('rfevb_puesto');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['federado', 'rfevb_id', 'rfevb_nombre', 'rfevb_genero', 'rfevb_puntos', 'rfevb_puesto', 'rfevb_actualizado_at']);
        });
    }
};

<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Personaje del usuario (no confundir con la columna `avatar`, que es su foto) para la playa 3D (cuerpo, piel, pelo, ropa...) y si
 * quiere aparecer en ella.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->json('personaje')->nullable()->after('role');
            $table->boolean('personaje_publico')->default(true)->after('personaje');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['personaje', 'personaje_publico']);
        });
    }
};

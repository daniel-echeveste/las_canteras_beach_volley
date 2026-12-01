<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Tipo de usuario: admin, club o jugador.
 *
 * Todos los usuarios existentes quedan como "jugador" (sin acceso al panel de
 * administración). Para dar permisos de administrador a una cuenta:
 *     php artisan usuarios:admin correo@ejemplo.com
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('role', 20)->default('jugador')->after('email')->index();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropIndex(['role']);
            $table->dropColumn('role');
        });
    }
};

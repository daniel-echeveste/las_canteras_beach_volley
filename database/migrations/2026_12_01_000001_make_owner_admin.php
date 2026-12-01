<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Hace administradora la cuenta del propietario de la web (y marca su correo
 * como verificado, porque las cuentas antiguas no lo tenían).
 * Si la cuenta no existe en esa base de datos, no hace nada.
 *
 * Para nombrar otros administradores:  php artisan usuarios:admin correo@ejemplo.com
 */
return new class extends Migration
{
    private const EMAIL = 'danielechevestegonzalez@gmail.com';

    public function up(): void
    {
        DB::table('users')->where('email', self::EMAIL)->update(['role' => 'admin']);
        DB::table('users')->where('email', self::EMAIL)->whereNull('email_verified_at')
            ->update(['email_verified_at' => now()]);
    }

    public function down(): void
    {
        DB::table('users')->where('email', self::EMAIL)->update(['role' => 'jugador']);
    }
};

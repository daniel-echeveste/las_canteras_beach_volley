<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;

/**
 * Cambia el tipo de una cuenta existente.
 *
 *   php artisan usuarios:admin correo@ejemplo.com            → admin
 *   php artisan usuarios:admin correo@ejemplo.com --rol=club → club
 *
 * Al hacer admin a alguien también se marca su correo como verificado (las
 * cuentas antiguas no lo tenían y si no, no podrían entrar al panel).
 */
class MakeAdmin extends Command
{
    protected $signature = 'usuarios:admin {email : Correo de la cuenta} {--rol=admin : admin, club o jugador}';

    protected $description = 'Cambia el tipo de usuario de una cuenta (por defecto, la hace administradora)';

    public function handle(): int
    {
        $rol = $this->option('rol');
        $validos = [User::ROLE_ADMIN, User::ROLE_CLUB, User::ROLE_JUGADOR];
        if (! in_array($rol, $validos, true)) {
            $this->error('Rol no válido. Usa: '.implode(', ', $validos));

            return self::FAILURE;
        }

        $user = User::where('email', $this->argument('email'))->first();
        if (! $user) {
            $this->error('No existe ninguna cuenta con ese correo.');

            return self::FAILURE;
        }

        $user->role = $rol;
        if ($rol === User::ROLE_ADMIN && ! $user->email_verified_at) {
            $user->email_verified_at = now();
        }
        $user->save();

        $this->info("{$user->email} ahora es: {$rol}");

        return self::SUCCESS;
    }
}

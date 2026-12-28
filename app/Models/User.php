<?php

namespace App\Models;

use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable implements MustVerifyEmail
{
    use HasApiTokens, HasFactory, Notifiable;

    // Tipos de usuario
    public const ROLE_ADMIN = 'admin';
    public const ROLE_CLUB = 'club';
    public const ROLE_JUGADOR = 'jugador';

    /** Tipos que se pueden elegir al registrarse (admin nunca). */
    public const ROLES_REGISTRO = [self::ROLE_CLUB, self::ROLE_JUGADOR];

    /**
     * The attributes that are mass assignable.
     *
     * 'role' NO es asignable en masa a propósito: así nadie puede convertirse
     * en admin enviando un campo extra en un formulario.
     *
     * @var array<int, string>
     */
    protected $fillable = [
        'name',
        'email',
        'password',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var array<int, string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * The attributes that should be cast.
     *
     * @var array<string, string>
     */
    protected $casts = [
        'email_verified_at' => 'datetime',
        'password' => 'hashed',
        'personaje' => 'array',
        'personaje_publico' => 'boolean',
        'federado' => 'boolean',
        'rfevb_id' => 'integer',
        'rfevb_puntos' => 'integer',
        'rfevb_puesto' => 'integer',
        'rfevb_actualizado_at' => 'datetime',
    ];

    public function isAdmin(): bool
    {
        return $this->role === self::ROLE_ADMIN;
    }

    public function hasRole(string ...$roles): bool
    {
        return in_array($this->role, $roles, true);
    }
}

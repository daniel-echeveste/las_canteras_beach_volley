<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CorreccionRecorte extends Model
{
    protected $table = 'correcciones_recorte';

    protected $fillable = [
        'user_id', 'origen', 'version_app', 'modo', 'duracion', 'n_rallies', 'n_falsos',
        'n_ajustes', 'n_faltan', 'datos', 'archivo', 'tamano', 'dispositivo', 'usar',
    ];

    protected $casts = [
        'usar' => 'boolean',
        'duracion' => 'float',
    ];

    protected $hidden = ['datos', 'archivo'];

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}

<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Correcciones que envían los usuarios de la herramienta de recorte (web/PC y
 * app Android) para mejorar el detector. No se guarda ningún vídeo: solo las
 * señales del partido (archivo .npz) y las marcas del usuario.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('correcciones_recorte', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('origen', 10);               // pc | android
            $table->string('version_app', 20)->nullable();
            $table->string('modo', 20)->nullable();
            $table->float('duracion')->default(0);      // segundos del vídeo original
            $table->unsignedSmallInteger('n_rallies')->default(0);
            $table->unsignedSmallInteger('n_falsos')->default(0);
            $table->unsignedSmallInteger('n_ajustes')->default(0);
            $table->unsignedSmallInteger('n_faltan')->default(0);
            $table->longText('datos');                  // JSON con rallies y marcas
            $table->string('archivo');                  // ruta en storage/app
            $table->unsignedInteger('tamano')->default(0);
            $table->string('dispositivo', 120)->nullable();
            $table->boolean('usar')->default(true);     // incluir al entrenar
            $table->timestamps();
            $table->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('correcciones_recorte');
    }
};

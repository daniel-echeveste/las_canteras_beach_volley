<?php

namespace App\Http\Controllers;

use Inertia\Inertia;

/**
 * Recortar vídeos (admins, clubes y jugadores). La página solo se sirve desde
 * aquí: todo el procesado lo hace el agente local (LCBV-Herramienta de Recorte) en el
 * ordenador de quien la usa; el servidor no recibe ningún vídeo.
 */
class VideoCutterController extends Controller
{
    public function index()
    {
        return Inertia::render('VideoCutter/Index', [
            'agente' => [
                'url' => config('services.recortar_videos.agente_url'),
                'descargaUrl' => config('services.recortar_videos.descarga_url'),
            ],
        ]);
    }
}

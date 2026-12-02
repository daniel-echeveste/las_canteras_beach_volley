<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'mailgun' => [
        'domain' => env('MAILGUN_DOMAIN'),
        'secret' => env('MAILGUN_SECRET'),
        'endpoint' => env('MAILGUN_ENDPOINT', 'api.mailgun.net'),
        'scheme' => 'https',
    ],

    'postmark' => [
        'token' => env('POSTMARK_TOKEN'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    // Recortar vídeos (Admin): agente local que se ejecuta en el PC del usuario
    'recortar_videos' => [
        // Dirección del agente local (no cambiar salvo que se cambie su puerto)
        'agente_url' => env('AGENTE_URL', 'http://127.0.0.1:8765'),
        // Dónde se descarga el instalador de la herramienta (puede ser una URL externa)
        'descarga_url' => env('AGENTE_DESCARGA_URL', 'https://github.com/daniel-echeveste/recortar-voley/releases/latest/download/LCBV-Recorte-Instalador.exe'),
    ],

];

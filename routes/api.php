<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| API Routes
|--------------------------------------------------------------------------
|
| Here is where you can register API routes for your application. These
| routes are loaded by the RouteServiceProvider and all of them will
| be assigned to the "api" middleware group. Make something great!
|
*/

Route::middleware('auth:sanctum')->get('/user', function (Request $request) {
    return $request->user();
});

// App Android LCBV-Autorrecorte: correcciones de un recorte (anónimas; señales +
// marcas, nunca el vídeo). Máximo 10 envíos por hora y IP.
Route::post('/recortes/correcciones', [\App\Http\Controllers\CorreccionRecorteController::class, 'storeApi'])
    ->middleware('throttle:10,60');

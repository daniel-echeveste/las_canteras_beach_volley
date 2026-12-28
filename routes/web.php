<?php

use App\Http\Controllers\ProfileController;
use Illuminate\Foundation\Application;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;
use App\Http\Controllers\MatchController; 
use App\Http\Controllers\RankingController;
use App\Http\Controllers\CalendarController;
use App\Http\Controllers\TournamentRegistrationController;
use App\Http\Controllers\AutonomicLeagueController;
use App\Http\Controllers\VideoCutterController;
use Illuminate\Http\Request;
/*
|--------------------------------------------------------------------------
| Web Routes
|--------------------------------------------------------------------------
|
| Here is where you can register web routes for your application. These
| routes are loaded by the RouteServiceProvider within a group which
| contains the "web" middleware group. Now create something great!
|
*/

Route::get('/', function () {
    $latestPosts = \App\Models\Post::where('is_published', true)
        ->latest()
        ->take(3)
        ->get();

    return Inertia::render('LandingPage', [
        'latestPosts' => $latestPosts,
        'league' => \App\Models\LeagueSnapshot::summary(),
        'season' => config('league.season'),
    ]);
});

Route::get('/liga-autonomica', [AutonomicLeagueController::class, 'index'])->name('autonomic.league');

Route::get('/blog', [\App\Http\Controllers\BlogController::class, 'index'])->name('blog');

// Recortar vídeos: pública (pestaña del menú). Todo el proceso lo hace el agente
// local en el PC de quien la usa; solo enviar correcciones exige iniciar sesión.
Route::get('/herramientas/recortar-videos', [VideoCutterController::class, 'index'])->name('video-cutter.index');
Route::get('/blog/{slug}', [\App\Http\Controllers\BlogController::class, 'show'])->name('blog.show');

Route::post('/tournament-registration/{postId}', [TournamentRegistrationController::class, 'store'])->name('tournament.register');



Route::get('/ranking', [RankingController::class, 'index'])->name('ranking');
Route::get('/ranking/torneos/{idPersona}', [RankingController::class, 'getTorneos'])->name('ranking.torneos');

Route::get('/calendario', [CalendarController::class, 'index'])->name('calendario');
Route::get('/calendario/clasificacion/{idTorneo}', [CalendarController::class, 'getClasificacion'])->name('calendario.clasificacion');

Route::get('/forecast', function () {
    return Inertia::render('Forecast');
})->name('forecast');

Route::get('/clubes-voleibol', function () {
    return Inertia::render('VolleyballClubs');
})->name('volleyball.clubs');

Route::get('/webgl', function () {
    return Inertia::render('WebGL/WebGLIndex');
})->name('webgl.index');



Route::get('/webcams', function () {
    return Inertia::render('WebCams');
})->name('webcams');



Route::get('/webgl/exp6', function () {
    return Inertia::render('WebGL/Exp6_BeachVolley/Exp6', [
        // Para abrir la herramienta de recorte dentro de la experiencia
        'agente' => [
            'url' => config('services.recortar_videos.agente_url'),
            'descargaUrl' => config('services.recortar_videos.descarga_url'),
        ],
    ]);
})->name('webgl.exp6');
// Datos para los paneles de la experiencia 3D (se piden al abrir cada lugar)
Route::get('/webgl/exp6/liga.json', [AutonomicLeagueController::class, 'data'])->name('webgl.exp6.liga');
Route::get('/webgl/exp6/ranking.json', [RankingController::class, 'data'])->name('webgl.exp6.ranking');
Route::get('/webgl/exp6/blog.json', [\App\Http\Controllers\BlogController::class, 'data'])->name('webgl.exp6.blog');
Route::get('/webgl/exp6/personajes.json', [\App\Http\Controllers\AvatarController::class, 'index'])->name('webgl.exp6.personajes');
Route::get('/webgl/exp6/blog/{slug}.json', [\App\Http\Controllers\BlogController::class, 'postData'])->name('webgl.exp6.post');


Route::get('/tienda', function () {
    return Inertia::render('Shop');
})->name('tienda');

// Política de privacidad (web y apps Android; la exige Google Play)
Route::get('/privacidad', fn () => Inertia::render('Privacidad'))->name('privacidad');

// Página de inicio tras iniciar sesión: los admins ven su panel; clubes y
// jugadores van directamente a la herramienta de recorte.
Route::get('/dashboard', function (Request $request) {
    if (! $request->user()->isAdmin()) {
        return redirect()->route('video-cutter.index');
    }

    return Inertia::render('Dashboard');
})->middleware(['auth', 'verified'])->name('dashboard');

Route::middleware('auth')->group(function () {
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');

    // Jugador federado: buscar su ficha en el ranking RFEVB y guardarla
    Route::get('/profile/federado/buscar', [\App\Http\Controllers\FederadoController::class, 'buscar'])
        ->middleware('throttle:30,1')->name('federado.buscar');
    Route::patch('/profile/federado', [\App\Http\Controllers\FederadoController::class, 'update'])->name('federado.update');

    // Creador de personaje para la playa 3D (opcional)
    Route::get('/personaje', [\App\Http\Controllers\AvatarController::class, 'edit'])->name('avatar.edit');
    Route::patch('/personaje', [\App\Http\Controllers\AvatarController::class, 'update'])->name('avatar.update');

    // Herramientas para cualquier usuario registrado con el correo confirmado
    // (admin, club o jugador)
    Route::middleware(['verified', 'role:admin,club,jugador'])->group(function () {
        // Correcciones de un recorte (señales + marcas, nunca el vídeo) para mejorar el detector
        Route::post('/herramientas/recortar-videos/correcciones', [\App\Http\Controllers\CorreccionRecorteController::class, 'storeWeb'])
            ->middleware('throttle:20,60')
            ->name('video-cutter.correcciones');
    });

    // Panel de administración: solo administradores con el correo confirmado
    Route::prefix('admin')->name('admin.')->middleware(['verified', 'role:admin'])->group(function () {
        Route::resource('posts', \App\Http\Controllers\Admin\PostController::class);
        Route::resource('matches', \App\Http\Controllers\Admin\MatchController::class);
        Route::get('/ads', [\App\Http\Controllers\Admin\AdSettingsController::class, 'index'])->name('ads.index');
        Route::post('/ads', [\App\Http\Controllers\Admin\AdSettingsController::class, 'update'])->name('ads.update');
        Route::get('/correcciones', [\App\Http\Controllers\Admin\CorreccionRecorteController::class, 'index'])->name('correcciones.index');
        Route::get('/correcciones/descargar', [\App\Http\Controllers\Admin\CorreccionRecorteController::class, 'descargar'])->name('correcciones.descargar');
        Route::patch('/correcciones/{correccion}', [\App\Http\Controllers\Admin\CorreccionRecorteController::class, 'update'])->name('correcciones.update');
        Route::delete('/correcciones/{correccion}', [\App\Http\Controllers\Admin\CorreccionRecorteController::class, 'destroy'])->name('correcciones.destroy');
    });
});



require __DIR__.'/auth.php';

<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\CorreccionRecorte;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use ZipArchive;

/**
 * Panel de admin: correcciones recibidas y descarga para reentrenar el
 * detector con aprender_correcciones.py (repositorio recortar-voley).
 */
class CorreccionRecorteController extends Controller
{
    public function index()
    {
        $correcciones = CorreccionRecorte::with('user:id,name,email')
            ->latest()
            ->paginate(30)
            ->through(fn (CorreccionRecorte $c) => [
                'id' => $c->id,
                'fecha' => $c->created_at->format('d/m/Y H:i'),
                'origen' => $c->origen,
                'usuario' => $c->user?->name,
                'version_app' => $c->version_app,
                'modo' => $c->modo,
                'duracion' => $c->duracion,
                'n_rallies' => $c->n_rallies,
                'n_falsos' => $c->n_falsos,
                'n_ajustes' => $c->n_ajustes,
                'n_faltan' => $c->n_faltan,
                'tamano' => $c->tamano,
                'dispositivo' => $c->dispositivo,
                'comentario' => json_decode($c->datos, true)['comentario'] ?? '',
                'usar' => $c->usar,
            ]);

        return Inertia::render('Admin/Correcciones/Index', [
            'correcciones' => $correcciones,
            'totales' => [
                'total' => CorreccionRecorte::count(),
                'usar' => CorreccionRecorte::where('usar', true)->count(),
                'falsos' => (int) CorreccionRecorte::sum('n_falsos'),
                'faltan' => (int) CorreccionRecorte::sum('n_faltan'),
            ],
            'zipDisponible' => class_exists(ZipArchive::class),
        ]);
    }

    public function update(Request $request, CorreccionRecorte $correccion)
    {
        $correccion->update(['usar' => $request->boolean('usar')]);

        return back();
    }

    public function destroy(CorreccionRecorte $correccion)
    {
        Storage::disk('local')->delete($correccion->archivo);
        $correccion->delete();

        return back();
    }

    /** ZIP con <id>.json + <id>.npz de todas las correcciones marcadas para usar. */
    public function descargar()
    {
        abort_unless(class_exists(ZipArchive::class), 500, 'El servidor no tiene la extensión zip de PHP.');
        $tmp = tempnam(sys_get_temp_dir(), 'corr');
        $zip = new ZipArchive();
        $zip->open($tmp, ZipArchive::OVERWRITE);
        $n = 0;
        CorreccionRecorte::where('usar', true)->orderBy('id')->chunk(100, function ($lote) use ($zip, &$n) {
            foreach ($lote as $c) {
                $ruta = Storage::disk('local')->path($c->archivo);
                if (! is_file($ruta)) {
                    continue;
                }
                $zip->addFromString(sprintf('%05d.json', $c->id), $c->datos);
                $zip->addFile($ruta, sprintf('%05d.npz', $c->id));
                $n++;
            }
        });
        if ($n === 0) {
            $zip->addFromString('LEEME.txt', 'No hay correcciones marcadas para usar.');
        }
        $zip->close();

        return response()->download($tmp, 'lcbv-correcciones-'.now()->format('Ymd-Hi').'.zip')->deleteFileAfterSend();
    }
}

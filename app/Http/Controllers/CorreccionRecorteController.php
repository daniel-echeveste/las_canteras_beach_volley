<?php

namespace App\Http\Controllers;

use App\Models\CorreccionRecorte;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * Recibe las correcciones de los recortes automáticos para mejorar el detector.
 *  - storeWeb: desde la página Recortar vídeos (usuario con sesión iniciada, PC)
 *  - storeApi: desde la app Android (anónima, con límite de envíos por IP)
 * Solo se aceptan las señales (.npz, un zip de numpy) y un JSON con las marcas.
 */
class CorreccionRecorteController extends Controller
{
    private const MAX_SENALES_KB = 8192;

    public function storeWeb(Request $request): JsonResponse
    {
        return $this->guardar($request, 'pc', $request->user()?->id);
    }

    public function storeApi(Request $request): JsonResponse
    {
        return $this->guardar($request, 'android', null);
    }

    private function guardar(Request $request, string $origen, ?int $userId): JsonResponse
    {
        $request->validate([
            'datos' => ['required', 'string', 'max:300000'],
            'senales' => ['required', 'file', 'max:'.self::MAX_SENALES_KB],
        ]);

        $datos = json_decode($request->input('datos'), true);
        if (! is_array($datos) || ! isset($datos['rallies']) || ! is_array($datos['rallies'])) {
            throw ValidationException::withMessages(['datos' => 'Formato de correcciones no válido.']);
        }
        $rallies = array_slice($datos['rallies'], 0, 500);
        $faltan = array_slice(is_array($datos['faltan'] ?? null) ? $datos['faltan'] : [], 0, 200);
        foreach ($rallies as $r) {
            if (! is_numeric($r['inicio'] ?? null) || ! is_numeric($r['fin'] ?? null)) {
                throw ValidationException::withMessages(['datos' => 'Rally sin tiempos válidos.']);
            }
        }

        // Las señales son un .npz (zip): se comprueba la firma "PK"
        $archivo = $request->file('senales');
        $cabecera = file_get_contents($archivo->getRealPath(), false, null, 0, 4);
        if ($cabecera !== "PK\x03\x04") {
            throw ValidationException::withMessages(['senales' => 'Archivo de señales no válido.']);
        }

        $ruta = $archivo->storeAs('correcciones/'.now()->format('Y-m'), Str::uuid().'.npz', 'local');

        $limpio = [
            'formato' => 1,
            'origen' => $origen,
            'version_app' => Str::limit((string) ($datos['version_app'] ?? ''), 20, ''),
            'modo' => Str::limit((string) ($datos['modo'] ?? ''), 20, ''),
            'duracion' => (float) ($datos['duracion'] ?? 0),
            'empieza_en' => (float) ($datos['empieza_en'] ?? 0),
            'margenes' => [
                'antes' => (float) ($datos['margenes']['antes'] ?? 0),
                'despues' => (float) ($datos['margenes']['despues'] ?? 0),
            ],
            'rallies' => array_map(fn ($r) => array_filter([
                'inicio' => (float) $r['inicio'],
                'fin' => (float) $r['fin'],
                'confianza' => isset($r['confianza']) ? (float) $r['confianza'] : null,
                'estado' => in_array($r['estado'] ?? 'ok', ['ok', 'falso', 'ajustado'], true) ? ($r['estado'] ?? 'ok') : 'ok',
                'inicio_corregido' => is_numeric($r['inicio_corregido'] ?? null) ? (float) $r['inicio_corregido'] : null,
                'fin_corregido' => is_numeric($r['fin_corregido'] ?? null) ? (float) $r['fin_corregido'] : null,
            ], fn ($v) => $v !== null), $rallies),
            'faltan' => array_values(array_filter(array_map(fn ($f) => is_numeric($f['inicio'] ?? null) && is_numeric($f['fin'] ?? null)
                ? ['inicio' => (float) $f['inicio'], 'fin' => (float) $f['fin']] : null, $faltan))),
            'comentario' => Str::limit(strip_tags((string) ($datos['comentario'] ?? '')), 1000, ''),
        ];

        CorreccionRecorte::create([
            'user_id' => $userId,
            'origen' => $origen,
            'version_app' => $limpio['version_app'] ?: null,
            'modo' => $limpio['modo'] ?: null,
            'duracion' => $limpio['duracion'],
            'n_rallies' => count($limpio['rallies']),
            'n_falsos' => collect($limpio['rallies'])->where('estado', 'falso')->count(),
            'n_ajustes' => collect($limpio['rallies'])->where('estado', 'ajustado')->count(),
            'n_faltan' => count($limpio['faltan']),
            'datos' => json_encode($limpio, JSON_UNESCAPED_UNICODE),
            'archivo' => $ruta,
            'tamano' => $archivo->getSize(),
            'dispositivo' => Str::limit((string) ($datos['dispositivo'] ?? ''), 120, '') ?: null,
        ]);

        return response()->json(['ok' => true, 'mensaje' => '¡Gracias! Tus correcciones ayudarán a mejorar el recorte.'], 201);
    }
}

<?php

namespace App\Http\Controllers;

use App\Services\RfevbRanking;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
 * "Soy jugador federado": el usuario lo marca en su cuenta y, si quiere,
 * elige su ficha del ranking de la RFEVB para que se vean sus puntos.
 */
class FederadoController extends Controller
{
    public function buscar(Request $request, RfevbRanking $ranking): JsonResponse
    {
        $q = trim((string) $request->query('q', ''));
        if (mb_strlen($q) < 3) {
            return response()->json(['jugadores' => []]);
        }

        return response()->json(['jugadores' => $ranking->buscar($q)]);
    }

    public function update(Request $request, RfevbRanking $ranking): RedirectResponse
    {
        $datos = $request->validate([
            'federado' => ['required', 'boolean'],
            'rfevb_id' => ['nullable', 'integer', 'min:1'],
        ]);
        $user = $request->user();

        if (! $datos['federado']) {
            $user->forceFill([
                'federado' => false,
                'rfevb_id' => null,
                'rfevb_nombre' => null,
                'rfevb_genero' => null,
                'rfevb_puntos' => null,
                'rfevb_puesto' => null,
                'rfevb_actualizado_at' => null,
            ])->save();

            return back()->with('status', 'federado-actualizado');
        }

        $ficha = null;
        if (! empty($datos['rfevb_id'])) {
            $ficha = $ranking->ficha((int) $datos['rfevb_id']);
            if (! $ficha) {
                throw ValidationException::withMessages([
                    'rfevb_id' => 'No encontramos esa ficha en el ranking de la RFEVB. Vuelve a buscarte.',
                ]);
            }
        }

        $user->forceFill([
            'federado' => true,
            'rfevb_id' => $ficha['id'] ?? null,
            'rfevb_nombre' => $ficha['nombre'] ?? null,
            'rfevb_genero' => $ficha['genero'] ?? null,
            'rfevb_puntos' => $ficha['puntos'] ?? null,
            'rfevb_puesto' => $ficha['puesto'] ?? null,
            'rfevb_actualizado_at' => $ficha ? now() : null,
        ])->save();

        return back()->with('status', 'federado-actualizado');
    }
}

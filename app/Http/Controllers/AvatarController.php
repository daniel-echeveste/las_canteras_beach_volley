<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Providers\RouteServiceProvider;
use App\Support\FiltroNombres;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Arr;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Creador de personaje (opcional, tras el registro o desde el perfil) y lista
 * pública de personajes para la playa 3D.
 */
class AvatarController extends Controller
{
    public function edit(Request $request): Response
    {
        return Inertia::render('Avatar/Edit', [
            'avatar' => $request->user()->personaje,
            'avatarPublic' => (bool) $request->user()->personaje_publico,
            'welcome' => $request->boolean('bienvenida'),
            'skipUrl' => RouteServiceProvider::HOME,
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $hex = 'regex:/^#[0-9a-fA-F]{6}$/';
        $data = $request->validate([
            'avatar' => ['required', 'array'],
            'avatar.body' => ['required', Rule::in(['m', 'f'])],
            'avatar.skin' => ['required', $hex],
            'avatar.build' => ['sometimes', Rule::in(['delgado', 'normal', 'fuerte'])],
            'avatar.height' => ['sometimes', Rule::in(['baja', 'media', 'alta'])],
            'avatar.hairStyle' => ['required', Rule::in(['corto', 'rapado', 'tupe', 'cresta', 'rizos', 'afro', 'bob', 'largo', 'ondulado', 'coleta', 'coleta_alta', 'mono', 'trenzas'])],
            'avatar.facialHair' => ['sometimes', Rule::in(['no', 'bigote', 'perilla', 'barba_corta', 'barba'])],
            'avatar.hairColor' => ['required', $hex],
            'avatar.top' => ['required', Rule::in(['camiseta', 'tirantes', 'crop', 'sin'])],
            'avatar.bottom' => ['sometimes', Rule::in(['corto', 'largo', 'slip'])],
            'avatar.capStyle' => ['sometimes', Rule::in(['gorra', 'visera', 'cinta'])],
            'avatar.topColor' => ['required', $hex],
            'avatar.bottomColor' => ['required', $hex],
            'avatar.cap' => ['nullable', $hex],
            'avatar.glasses' => ['required', 'boolean'],
            'avatar.number' => ['nullable', 'integer', 'min:0', 'max:99'],
            // nombre que se ve encima del personaje (si se deja vacío, el nombre de pila)
            'avatar.displayName' => [
                'nullable', 'string', 'max:16', 'regex:/^[\pL\pN ._\-]+$/u',
                function (string $attr, mixed $value, \Closure $fail) {
                    if (! FiltroNombres::esValido($value)) {
                        $fail('Ese nombre no está permitido. Prueba con otro.');
                    }
                },
            ],
            'avatarPublic' => ['required', 'boolean'],
        ], [
            'avatar.displayName.regex' => 'Solo letras, números, espacios, puntos, guiones y guiones bajos.',
            'avatar.displayName.max' => 'Máximo 16 caracteres.',
        ]);

        $user = $request->user();
        // solo las claves validadas, nada más
        $avatar = Arr::only($data['avatar'], ['body', 'build', 'height', 'skin', 'hairStyle', 'hairColor', 'facialHair', 'top', 'topColor', 'bottom', 'bottomColor', 'capStyle', 'cap', 'glasses', 'number', 'displayName']);
        $avatar['displayName'] = trim(preg_replace('/\s+/u', ' ', (string) ($avatar['displayName'] ?? ''))) ?: null;
        $user->personaje = $avatar;
        $user->personaje_publico = $data['avatarPublic'];
        $user->save();

        return back()->with('status', 'avatar-saved');
    }

    /** Personajes públicos para la playa 3D: solo el nombre de pila y el aspecto. */
    public function index(Request $request): JsonResponse
    {
        $me = $request->user();
        $list = User::query()
            ->whereNotNull('personaje')
            ->where('personaje_publico', true)
            ->when($me, fn ($q) => $q->whereKeyNot($me->id))
            ->inRandomOrder()
            ->limit(60)
            ->get(['id', 'name', 'personaje'])
            ->map(fn (User $u) => ['name' => self::shownName($u), 'look' => $u->personaje])
            ->values();

        return response()->json([
            'me' => $me && $me->personaje ? ['name' => self::shownName($me), 'look' => $me->personaje] : null,
            'others' => $list,
        ]);
    }

    /** El nombre elegido en el creador o, si no hay, el nombre de pila. */
    private static function shownName(User $u): string
    {
        $chosen = trim((string) ($u->personaje['displayName'] ?? ''));

        if ($chosen !== '' && FiltroNombres::esValido($chosen)) {
            return Str::limit($chosen, 16, '');
        }
        $first = self::firstName($u->name);

        // el nombre del registro no pasa por el creador: si no es válido, uno neutro
        return FiltroNombres::esValido($first) ? $first : 'Jugador';
    }

    private static function firstName(string $name): string
    {
        return Str::limit(Str::of($name)->trim()->explode(' ')->first() ?: 'Jugador', 16, '');
    }
}

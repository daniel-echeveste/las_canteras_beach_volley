<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Providers\RouteServiceProvider;
use Illuminate\Auth\Events\Registered;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules;
use Inertia\Inertia;
use Inertia\Response;

class RegisteredUserController extends Controller
{
    /**
     * Display the registration view.
     */
    public function create(): Response
    {
        return Inertia::render('Auth/Register');
    }

    /**
     * Handle an incoming registration request.
     *
     * @throws \Illuminate\Validation\ValidationException
     */
    public function store(Request $request): RedirectResponse
    {
        $request->validate([
            // Solo se puede elegir club o jugador; "admin" nunca desde el registro
            'role' => ['required', Rule::in(User::ROLES_REGISTRO)],
            'name' => 'required|string|max:255',
            'email' => 'required|string|lowercase|email|max:255|unique:'.User::class,
            'password' => ['required', 'confirmed', Rules\Password::defaults()],
        ], [
            'role.required' => 'Indica si te registras como club o como jugador.',
            'role.in' => 'Tipo de cuenta no válido.',
        ]);

        $user = User::create([
            'name' => $request->name,
            'email' => $request->email,
            'password' => Hash::make($request->password),
        ]);
        // 'role' no es asignable en masa: se fija aquí, ya validado
        $user->role = $request->role;
        $user->save();

        // Envía el correo de confirmación (el usuario no puede usar las
        // herramientas hasta confirmar su dirección)
        event(new Registered($user));

        Auth::login($user);

        // Paso opcional: crear su personaje para la playa 3D (se puede saltar)
        return redirect()->route('avatar.edit', ['bienvenida' => 1]);
    }
}

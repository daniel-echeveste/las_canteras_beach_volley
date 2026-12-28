import { useEffect } from 'react';
import GuestLayout, { AuthButton, AuthError, AuthInput, AuthLabel, authLink } from '@/Layouts/GuestLayout';
import { Icon } from '@/Components/ui';
import { Link, useForm } from '@inertiajs/react';

// Tipos de cuenta que se pueden elegir al registrarse
const TIPOS = [
    { valor: 'jugador', titulo: 'Jugador', texto: 'Juegas al vóley playa', icono: 'users' },
    { valor: 'club', titulo: 'Club', texto: 'Representas a un club o escuela', icono: 'trophy' },
];

export default function Register() {
    const { data, setData, post, processing, errors, reset } = useForm({
        role: 'jugador',
        name: '',
        email: '',
        password: '',
        password_confirmation: '',
    });

    useEffect(() => {
        return () => {
            reset('password', 'password_confirmation');
        };
    }, []);

    const submit = (e) => {
        e.preventDefault();

        post(route('register'));
    };

    return (
        <GuestLayout
            title="Crear cuenta - Las Canteras Beach Volley"
            heading="Únete a la playa"
            subtitle="Crea tu cuenta de jugador o de club en un minuto."
        >
            <form onSubmit={submit} className="space-y-5">
                <fieldset>
                    <legend className="block text-sm font-bold text-gray-800 mb-1.5">Tipo de cuenta</legend>
                    <div className="grid grid-cols-2 gap-3">
                        {TIPOS.map((t) => {
                            const activo = data.role === t.valor;
                            return (
                                <label
                                    key={t.valor}
                                    className={`cursor-pointer rounded-2xl border-2 p-3.5 text-sm transition-all has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[#1CA9C9]/40 ${
                                        activo
                                            ? 'border-[#1CA9C9] bg-[#1CA9C9]/[0.07]'
                                            : 'border-gray-200 hover:border-[#1CA9C9]/50 hover:bg-[#FFF8E8]/60'
                                    }`}
                                >
                                    <input
                                        type="radio"
                                        name="role"
                                        value={t.valor}
                                        checked={activo}
                                        onChange={(e) => setData('role', e.target.value)}
                                        className="sr-only"
                                    />
                                    <span
                                        className={`mb-2 grid w-8 h-8 place-items-center rounded-lg transition-colors ${
                                            activo ? 'bg-[#1CA9C9] text-white' : 'bg-[#1CA9C9]/10 text-[#1CA9C9]'
                                        }`}
                                    >
                                        <Icon name={t.icono} />
                                    </span>
                                    <span className="block font-extrabold text-gray-900">{t.titulo}</span>
                                    <span className="block text-gray-500 text-xs mt-0.5 leading-snug">{t.texto}</span>
                                </label>
                            );
                        })}
                    </div>
                    <AuthError message={errors.role} />
                </fieldset>

                <div>
                    <AuthLabel htmlFor="name">{data.role === 'club' ? 'Nombre del club' : 'Nombre'}</AuthLabel>
                    <AuthInput
                        id="name"
                        name="name"
                        value={data.name}
                        autoComplete={data.role === 'club' ? 'organization' : 'name'}
                        isFocused={true}
                        invalid={!!errors.name}
                        onChange={(e) => setData('name', e.target.value)}
                        required
                    />
                    <AuthError message={errors.name} />
                </div>

                <div>
                    <AuthLabel htmlFor="email">Correo electrónico</AuthLabel>
                    <AuthInput
                        id="email"
                        type="email"
                        name="email"
                        value={data.email}
                        autoComplete="username"
                        placeholder="tu@correo.com"
                        invalid={!!errors.email}
                        onChange={(e) => setData('email', e.target.value)}
                        required
                    />
                    {errors.email ? (
                        <AuthError message={errors.email} />
                    ) : (
                        <p className="text-xs text-gray-500 mt-1.5">Te enviaremos un correo para confirmarlo.</p>
                    )}
                </div>

                <div className="grid sm:grid-cols-2 gap-5 sm:gap-3">
                    <div>
                        <AuthLabel htmlFor="password">Contraseña</AuthLabel>
                        <AuthInput
                            id="password"
                            type="password"
                            name="password"
                            value={data.password}
                            autoComplete="new-password"
                            invalid={!!errors.password}
                            onChange={(e) => setData('password', e.target.value)}
                            required
                        />
                    </div>
                    <div>
                        <AuthLabel htmlFor="password_confirmation">Repítela</AuthLabel>
                        <AuthInput
                            id="password_confirmation"
                            type="password"
                            name="password_confirmation"
                            value={data.password_confirmation}
                            autoComplete="new-password"
                            invalid={!!errors.password_confirmation}
                            onChange={(e) => setData('password_confirmation', e.target.value)}
                            required
                        />
                    </div>
                    {(errors.password || errors.password_confirmation) && (
                        <div className="sm:col-span-2 -mt-3 sm:mt-0">
                            <AuthError message={errors.password} />
                            <AuthError message={errors.password_confirmation} />
                        </div>
                    )}
                </div>

                <AuthButton disabled={processing}>{processing ? 'Creando cuenta…' : 'Crear cuenta'}</AuthButton>
            </form>

            <p className="mt-6 pt-6 border-t border-gray-100 text-center text-sm text-gray-600">
                ¿Ya tienes cuenta?{' '}
                <Link href={route('login')} className={authLink}>
                    Entra aquí
                </Link>
            </p>
        </GuestLayout>
    );
}

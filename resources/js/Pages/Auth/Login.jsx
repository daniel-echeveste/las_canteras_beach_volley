import { useEffect } from 'react';
import GuestLayout, { AuthButton, AuthError, AuthInput, AuthLabel, AuthNotice, authLink, traducirEstado } from '@/Layouts/GuestLayout';
import { Link, useForm } from '@inertiajs/react';

export default function Login({ status, canResetPassword }) {
    const { data, setData, post, processing, errors, reset } = useForm({
        email: '',
        password: '',
        remember: false,
    });

    useEffect(() => {
        return () => {
            reset('password');
        };
    }, []);

    const submit = (e) => {
        e.preventDefault();

        post(route('login'));
    };

    return (
        <GuestLayout
            title="Entrar - Las Canteras Beach Volley"
            heading="Hola de nuevo"
            subtitle="Entra en tu cuenta para seguir jugando en Las Canteras."
        >
            {status && <AuthNotice className="mb-5">{traducirEstado(status)}</AuthNotice>}

            <form onSubmit={submit} className="space-y-5">
                <div>
                    <AuthLabel htmlFor="email">Correo electrónico</AuthLabel>
                    <AuthInput
                        id="email"
                        type="email"
                        name="email"
                        value={data.email}
                        autoComplete="username"
                        placeholder="tu@correo.com"
                        isFocused={true}
                        invalid={!!errors.email}
                        onChange={(e) => setData('email', e.target.value)}
                    />
                    <AuthError message={errors.email} />
                </div>

                <div>
                    <div className="flex items-baseline justify-between gap-3">
                        <AuthLabel htmlFor="password">Contraseña</AuthLabel>
                        {canResetPassword && (
                            <Link href={route('password.request')} className={`text-xs ${authLink}`}>
                                ¿La has olvidado?
                            </Link>
                        )}
                    </div>
                    <AuthInput
                        id="password"
                        type="password"
                        name="password"
                        value={data.password}
                        autoComplete="current-password"
                        invalid={!!errors.password}
                        onChange={(e) => setData('password', e.target.value)}
                    />
                    <AuthError message={errors.password} />
                </div>

                <label className="flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                        type="checkbox"
                        name="remember"
                        checked={data.remember}
                        onChange={(e) => setData('remember', e.target.checked)}
                        className="w-4 h-4 rounded border-gray-300 text-[#1CA9C9] focus:ring-[#1CA9C9]"
                    />
                    <span className="text-sm text-gray-600">Mantener la sesión iniciada</span>
                </label>

                <AuthButton disabled={processing}>{processing ? 'Entrando…' : 'Entrar'}</AuthButton>
            </form>

            <p className="mt-6 pt-6 border-t border-gray-100 text-center text-sm text-gray-600">
                ¿Aún no tienes cuenta?{' '}
                <Link href={route('register')} className={authLink}>
                    Crea una gratis
                </Link>
            </p>
        </GuestLayout>
    );
}

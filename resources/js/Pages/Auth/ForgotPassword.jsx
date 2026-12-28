import GuestLayout, { AuthButton, AuthError, AuthInput, AuthLabel, AuthNotice, authLink, traducirEstado } from '@/Layouts/GuestLayout';
import { Link, useForm } from '@inertiajs/react';

export default function ForgotPassword({ status }) {
    const { data, setData, post, processing, errors } = useForm({
        email: '',
    });

    const submit = (e) => {
        e.preventDefault();

        post(route('password.email'));
    };

    return (
        <GuestLayout
            title="Recuperar contraseña - Las Canteras Beach Volley"
            heading="¿Olvidaste tu contraseña?"
            subtitle="Sin problema: te mandamos un enlace para elegir una nueva."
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
                        required
                    />
                    {errors.email ? (
                        <AuthError message={errors.email} />
                    ) : (
                        <p className="text-xs text-gray-500 mt-1.5">El mismo con el que creaste la cuenta.</p>
                    )}
                </div>

                <AuthButton disabled={processing}>{processing ? 'Enviando…' : 'Enviarme el enlace'}</AuthButton>
            </form>

            <p className="mt-6 pt-6 border-t border-gray-100 text-center text-sm text-gray-600">
                ¿Ya te acuerdas?{' '}
                <Link href={route('login')} className={authLink}>
                    Volver a entrar
                </Link>
            </p>
        </GuestLayout>
    );
}

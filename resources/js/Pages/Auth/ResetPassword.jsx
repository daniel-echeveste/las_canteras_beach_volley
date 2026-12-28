import { useEffect } from 'react';
import GuestLayout, { AuthButton, AuthError, AuthInput, AuthLabel } from '@/Layouts/GuestLayout';
import { useForm } from '@inertiajs/react';

export default function ResetPassword({ token, email }) {
    const { data, setData, post, processing, errors, reset } = useForm({
        token: token,
        email: email,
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

        post(route('password.store'));
    };

    return (
        <GuestLayout
            title="Nueva contraseña - Las Canteras Beach Volley"
            heading="Elige una contraseña nueva"
            subtitle="Escríbela dos veces y vuelve a la playa."
        >
            <form onSubmit={submit} className="space-y-5">
                <div>
                    <AuthLabel htmlFor="email">Correo electrónico</AuthLabel>
                    <AuthInput
                        id="email"
                        type="email"
                        name="email"
                        value={data.email}
                        autoComplete="username"
                        invalid={!!errors.email}
                        onChange={(e) => setData('email', e.target.value)}
                        required
                    />
                    <AuthError message={errors.email} />
                </div>

                <div>
                    <AuthLabel htmlFor="password">Contraseña nueva</AuthLabel>
                    <AuthInput
                        id="password"
                        type="password"
                        name="password"
                        value={data.password}
                        autoComplete="new-password"
                        isFocused={true}
                        invalid={!!errors.password}
                        onChange={(e) => setData('password', e.target.value)}
                        required
                    />
                    <AuthError message={errors.password} />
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
                    <AuthError message={errors.password_confirmation} />
                </div>

                <AuthButton disabled={processing}>{processing ? 'Guardando…' : 'Guardar contraseña'}</AuthButton>
            </form>
        </GuestLayout>
    );
}

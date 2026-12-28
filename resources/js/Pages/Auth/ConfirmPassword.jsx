import { useEffect } from 'react';
import GuestLayout, { AuthButton, AuthError, AuthInput, AuthLabel } from '@/Layouts/GuestLayout';
import { useForm } from '@inertiajs/react';

export default function ConfirmPassword() {
    const { data, setData, post, processing, errors, reset } = useForm({
        password: '',
    });

    useEffect(() => {
        return () => {
            reset('password');
        };
    }, []);

    const submit = (e) => {
        e.preventDefault();

        post(route('password.confirm'));
    };

    return (
        <GuestLayout
            title="Confirmar contraseña - Las Canteras Beach Volley"
            eyebrow="Zona protegida"
            heading="Confirma que eres tú"
            subtitle="Por seguridad, escribe tu contraseña antes de seguir."
        >
            <form onSubmit={submit} className="space-y-5">
                <div>
                    <AuthLabel htmlFor="password">Contraseña</AuthLabel>
                    <AuthInput
                        id="password"
                        type="password"
                        name="password"
                        value={data.password}
                        autoComplete="current-password"
                        isFocused={true}
                        invalid={!!errors.password}
                        onChange={(e) => setData('password', e.target.value)}
                        required
                    />
                    <AuthError message={errors.password} />
                </div>

                <AuthButton disabled={processing}>{processing ? 'Comprobando…' : 'Confirmar'}</AuthButton>
            </form>
        </GuestLayout>
    );
}

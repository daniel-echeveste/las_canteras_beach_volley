import { useRef } from 'react';
import { useForm } from '@inertiajs/react';
import { AuthButton, AuthError, AuthInput, AuthLabel } from '@/Components/form';
import Guardado from './Guardado';

export default function UpdatePasswordForm({ className = '' }) {
    const passwordInput = useRef();
    const currentPasswordInput = useRef();

    const { data, setData, errors, put, reset, processing, recentlySuccessful } = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });

    const updatePassword = (e) => {
        e.preventDefault();

        put(route('password.update'), {
            preserveScroll: true,
            onSuccess: () => reset(),
            onError: (errors) => {
                if (errors.password) {
                    reset('password', 'password_confirmation');
                    passwordInput.current.focus();
                }

                if (errors.current_password) {
                    reset('current_password');
                    currentPasswordInput.current.focus();
                }
            },
        });
    };

    return (
        <form onSubmit={updatePassword} className={`space-y-5 ${className}`}>
            <div className="sm:max-w-[calc(50%-0.625rem)]">
                <AuthLabel htmlFor="current_password">Contraseña actual</AuthLabel>
                <AuthInput
                    id="current_password"
                    ref={currentPasswordInput}
                    value={data.current_password}
                    invalid={!!errors.current_password}
                    onChange={(e) => setData('current_password', e.target.value)}
                    type="password"
                    autoComplete="current-password"
                />
                <AuthError message={errors.current_password} />
            </div>

            <div className="grid sm:grid-cols-2 gap-5">
                <div>
                    <AuthLabel htmlFor="password">Contraseña nueva</AuthLabel>
                    <AuthInput
                        id="password"
                        ref={passwordInput}
                        value={data.password}
                        invalid={!!errors.password}
                        onChange={(e) => setData('password', e.target.value)}
                        type="password"
                        autoComplete="new-password"
                    />
                    <AuthError message={errors.password} />
                </div>

                <div>
                    <AuthLabel htmlFor="password_confirmation">Repítela</AuthLabel>
                    <AuthInput
                        id="password_confirmation"
                        value={data.password_confirmation}
                        invalid={!!errors.password_confirmation}
                        onChange={(e) => setData('password_confirmation', e.target.value)}
                        type="password"
                        autoComplete="new-password"
                    />
                    <AuthError message={errors.password_confirmation} />
                </div>
            </div>

            <div className="flex items-center gap-4">
                <AuthButton full={false} disabled={processing}>
                    Cambiar contraseña
                </AuthButton>
                <Guardado show={recentlySuccessful} />
            </div>
        </form>
    );
}

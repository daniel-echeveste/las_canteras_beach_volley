import { Link, useForm, usePage } from '@inertiajs/react';
import { AuthButton, AuthError, AuthInput, AuthLabel, AuthNotice, authLink } from '@/Components/form';
import Guardado from './Guardado';

export default function UpdateProfileInformation({ mustVerifyEmail, status, className = '' }) {
    const user = usePage().props.auth.user;

    const { data, setData, patch, errors, processing, recentlySuccessful } = useForm({
        name: user.name,
        email: user.email,
    });

    const submit = (e) => {
        e.preventDefault();

        patch(route('profile.update'), { preserveScroll: true });
    };

    return (
        <form onSubmit={submit} className={`space-y-5 ${className}`}>
            <div className="grid sm:grid-cols-2 gap-5">
                <div>
                    <AuthLabel htmlFor="name">{user.role === 'club' ? 'Nombre del club' : 'Nombre'}</AuthLabel>
                    <AuthInput
                        id="name"
                        value={data.name}
                        invalid={!!errors.name}
                        onChange={(e) => setData('name', e.target.value)}
                        required
                        autoComplete={user.role === 'club' ? 'organization' : 'name'}
                    />
                    <AuthError message={errors.name} />
                </div>

                <div>
                    <AuthLabel htmlFor="email">Correo electrónico</AuthLabel>
                    <AuthInput
                        id="email"
                        type="email"
                        value={data.email}
                        invalid={!!errors.email}
                        onChange={(e) => setData('email', e.target.value)}
                        required
                        autoComplete="username"
                    />
                    <AuthError message={errors.email} />
                </div>
            </div>

            {mustVerifyEmail && user.email_verified_at === null && (
                <div className="rounded-xl bg-[#FFD369]/25 px-4 py-3 text-sm text-gray-800">
                    Aún no has confirmado tu correo.{' '}
                    <Link href={route('verification.send')} method="post" as="button" className={authLink}>
                        Reenviar el correo de confirmación
                    </Link>
                </div>
            )}
            {status === 'verification-link-sent' && (
                <AuthNotice>Te hemos enviado un nuevo enlace de confirmación.</AuthNotice>
            )}

            <div className="flex items-center gap-4">
                <AuthButton full={false} disabled={processing}>
                    Guardar cambios
                </AuthButton>
                <Guardado show={recentlySuccessful} />
            </div>
        </form>
    );
}

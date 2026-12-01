import { useEffect } from 'react';
import GuestLayout from '@/Layouts/GuestLayout';
import InputError from '@/Components/InputError';
import InputLabel from '@/Components/InputLabel';
import PrimaryButton from '@/Components/PrimaryButton';
import TextInput from '@/Components/TextInput';
import { Head, Link, useForm } from '@inertiajs/react';

// Tipos de cuenta que se pueden elegir al registrarse
const TIPOS = [
    { valor: 'jugador', titulo: 'Jugador', texto: 'Juegas al vóley playa' },
    { valor: 'club', titulo: 'Club', texto: 'Representas a un club o escuela' },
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
        <GuestLayout>
            <Head title="Crear cuenta" />

            <form onSubmit={submit}>
                <fieldset>
                    <legend className="block font-medium text-sm text-gray-700">Tipo de cuenta</legend>
                    <div className="mt-1 grid grid-cols-2 gap-3">
                        {TIPOS.map((t) => (
                            <label
                                key={t.valor}
                                className={`cursor-pointer rounded-md border p-3 text-sm transition-colors ${
                                    data.role === t.valor
                                        ? 'border-indigo-500 bg-indigo-50 ring-1 ring-indigo-500'
                                        : 'border-gray-300 hover:border-gray-400'
                                }`}
                            >
                                <input
                                    type="radio"
                                    name="role"
                                    value={t.valor}
                                    checked={data.role === t.valor}
                                    onChange={(e) => setData('role', e.target.value)}
                                    className="sr-only"
                                />
                                <span className="block font-semibold text-gray-900">{t.titulo}</span>
                                <span className="block text-gray-500 text-xs mt-0.5">{t.texto}</span>
                            </label>
                        ))}
                    </div>
                    <InputError message={errors.role} className="mt-2" />
                </fieldset>

                <div className="mt-4">
                    <InputLabel htmlFor="name" value={data.role === 'club' ? 'Nombre del club' : 'Nombre'} />

                    <TextInput
                        id="name"
                        name="name"
                        value={data.name}
                        className="mt-1 block w-full"
                        autoComplete={data.role === 'club' ? 'organization' : 'name'}
                        isFocused={true}
                        onChange={(e) => setData('name', e.target.value)}
                        required
                    />

                    <InputError message={errors.name} className="mt-2" />
                </div>

                <div className="mt-4">
                    <InputLabel htmlFor="email" value="Correo electrónico" />

                    <TextInput
                        id="email"
                        type="email"
                        name="email"
                        value={data.email}
                        className="mt-1 block w-full"
                        autoComplete="username"
                        onChange={(e) => setData('email', e.target.value)}
                        required
                    />
                    <p className="text-xs text-gray-500 mt-1">Te enviaremos un correo para confirmarlo.</p>

                    <InputError message={errors.email} className="mt-2" />
                </div>

                <div className="mt-4">
                    <InputLabel htmlFor="password" value="Contraseña" />

                    <TextInput
                        id="password"
                        type="password"
                        name="password"
                        value={data.password}
                        className="mt-1 block w-full"
                        autoComplete="new-password"
                        onChange={(e) => setData('password', e.target.value)}
                        required
                    />

                    <InputError message={errors.password} className="mt-2" />
                </div>

                <div className="mt-4">
                    <InputLabel htmlFor="password_confirmation" value="Repite la contraseña" />

                    <TextInput
                        id="password_confirmation"
                        type="password"
                        name="password_confirmation"
                        value={data.password_confirmation}
                        className="mt-1 block w-full"
                        autoComplete="new-password"
                        onChange={(e) => setData('password_confirmation', e.target.value)}
                        required
                    />

                    <InputError message={errors.password_confirmation} className="mt-2" />
                </div>

                <div className="flex items-center justify-end mt-4">
                    <Link
                        href={route('login')}
                        className="underline text-sm text-gray-600 hover:text-gray-900 rounded-md focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500"
                    >
                        ¿Ya tienes cuenta?
                    </Link>

                    <PrimaryButton className="ms-4" disabled={processing}>
                        Crear cuenta
                    </PrimaryButton>
                </div>
            </form>
        </GuestLayout>
    );
}

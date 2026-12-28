import { useRef, useState } from 'react';
import { useForm } from '@inertiajs/react';
import Modal from '@/Components/Modal';
import { AuthError, AuthInput, AuthLabel } from '@/Components/form';

const botonRojo =
    'inline-flex items-center justify-center rounded-full bg-red-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-red-700 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-red-300 focus-visible:ring-offset-2 disabled:opacity-50';

export default function DeleteUserForm({ className = '' }) {
    const [confirmingUserDeletion, setConfirmingUserDeletion] = useState(false);
    const passwordInput = useRef();

    const {
        data,
        setData,
        delete: destroy,
        processing,
        reset,
        errors,
    } = useForm({
        password: '',
    });

    const deleteUser = (e) => {
        e.preventDefault();

        destroy(route('profile.destroy'), {
            preserveScroll: true,
            onSuccess: () => closeModal(),
            onError: () => passwordInput.current.focus(),
            onFinish: () => reset(),
        });
    };

    const closeModal = () => {
        setConfirmingUserDeletion(false);

        reset();
    };

    return (
        <div className={className}>
            <p className="text-sm text-gray-600 mb-4">
                Si la borras perderás tu ficha de federado, tu personaje 3D y todo lo que hayas guardado. No se puede
                deshacer.
            </p>
            <button type="button" onClick={() => setConfirmingUserDeletion(true)} className={botonRojo}>
                Borrar mi cuenta
            </button>

            <Modal show={confirmingUserDeletion} onClose={closeModal}>
                <form onSubmit={deleteUser} className="p-6 sm:p-8">
                    <h2 className="text-xl font-extrabold text-gray-900">¿Seguro que quieres borrar tu cuenta?</h2>
                    <p className="mt-2 text-sm text-gray-600">
                        Se borrarán tu cuenta y todos sus datos para siempre. Escribe tu contraseña para confirmarlo.
                    </p>

                    <div className="mt-6">
                        <AuthLabel htmlFor="password" className="sr-only">
                            Contraseña
                        </AuthLabel>
                        <AuthInput
                            id="password"
                            type="password"
                            name="password"
                            ref={passwordInput}
                            value={data.password}
                            invalid={!!errors.password}
                            onChange={(e) => setData('password', e.target.value)}
                            isFocused
                            placeholder="Tu contraseña"
                        />
                        <AuthError message={errors.password} />
                    </div>

                    <div className="mt-6 flex flex-wrap justify-end gap-3">
                        <button
                            type="button"
                            onClick={closeModal}
                            className="inline-flex items-center rounded-full bg-gray-100 px-5 py-2.5 text-sm font-bold text-gray-700 hover:bg-gray-200 transition-colors"
                        >
                            Cancelar
                        </button>
                        <button className={botonRojo} disabled={processing}>
                            Borrar mi cuenta
                        </button>
                    </div>
                </form>
            </Modal>
        </div>
    );
}

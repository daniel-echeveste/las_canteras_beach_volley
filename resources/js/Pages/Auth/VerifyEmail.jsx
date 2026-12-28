import GuestLayout, { AuthButton, AuthNotice, authLink } from '@/Layouts/GuestLayout';
import { Link, useForm } from '@inertiajs/react';

export default function VerifyEmail({ status }) {
    const { post, processing } = useForm({});

    const submit = (e) => {
        e.preventDefault();

        post(route('verification.send'));
    };

    return (
        <GuestLayout
            title="Confirma tu correo - Las Canteras Beach Volley"
            heading="Confirma tu correo"
            subtitle="Un último paso y ya estás dentro."
        >
            <div className="text-center">
                <div className="mx-auto mb-4 grid w-14 h-14 place-items-center rounded-2xl bg-[#FFD369]/30 text-[#0D5C6E]">
                    <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                </div>
                <p className="text-sm text-gray-600 leading-relaxed">
                    ¡Gracias por registrarte! Pulsa el enlace que te acabamos de enviar para confirmar tu dirección. Si no
                    lo encuentras, revisa la carpeta de spam o pide que te lo enviemos de nuevo.
                </p>
            </div>

            {status === 'verification-link-sent' && (
                <AuthNotice className="mt-5">
                    Te hemos enviado un nuevo enlace de confirmación al correo con el que te registraste.
                </AuthNotice>
            )}

            <form onSubmit={submit} className="mt-6">
                <AuthButton disabled={processing}>{processing ? 'Enviando…' : 'Reenviar correo'}</AuthButton>
            </form>

            <p className="mt-6 pt-6 border-t border-gray-100 text-center text-sm text-gray-600">
                ¿Te equivocaste de correo?{' '}
                <Link href={route('logout')} method="post" as="button" className={authLink}>
                    Cerrar sesión
                </Link>
            </p>
        </GuestLayout>
    );
}

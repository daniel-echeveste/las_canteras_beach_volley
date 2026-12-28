import { Link } from '@inertiajs/react';
import { PageShell } from '@/Components/ui';

/**
 * Marco de las páginas de cuenta (entrar, crear cuenta, contraseña...):
 * cabecera y pie de la web, franja de mar con la ola y la tarjeta encima.
 */
export default function Guest({ title, eyebrow = 'Tu cuenta', heading, subtitle, children }) {
    return (
        <PageShell title={title}>
            <section className="relative overflow-hidden bg-[#0D5C6E] pt-28 pb-40 sm:pb-44">
                <div className="absolute inset-0 bg-gradient-to-br from-[#1CA9C9] via-[#127F98] to-[#0B3F4C]" />
                <div className="absolute -top-32 -right-24 w-[28rem] h-[28rem] rounded-full bg-[#FFD369]/20 blur-3xl" aria-hidden="true" />
                <div className="absolute -bottom-40 -left-20 w-[26rem] h-[26rem] rounded-full bg-white/10 blur-3xl" aria-hidden="true" />
                <svg className="absolute left-1/2 -translate-x-1/2 top-24 w-[40rem] max-w-[90%] opacity-[0.07]" viewBox="0 0 400 160" fill="none" stroke="white" strokeWidth="1.5" aria-hidden="true">
                    <rect x="10" y="10" width="380" height="20" rx="3" />
                    {Array.from({ length: 19 }).map((_, i) => <line key={`v${i}`} x1={20 + i * 20} y1="30" x2={20 + i * 20} y2="150" />)}
                    {Array.from({ length: 6 }).map((_, i) => <line key={`h${i}`} x1="10" y1={50 + i * 20} x2="390" y2={50 + i * 20} />)}
                </svg>

                <div className="relative max-w-md mx-auto px-4 text-center">
                    <span className="inline-flex items-center gap-2 text-[#FFD369] text-xs font-bold uppercase tracking-[0.2em] mb-3">
                        <span className="w-6 h-px bg-[#FFD369]" />
                        {eyebrow}
                        <span className="w-6 h-px bg-[#FFD369]" />
                    </span>
                    {heading && <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight leading-tight">{heading}</h1>}
                    {subtitle && <p className="mt-3 text-white/75">{subtitle}</p>}
                </div>

                <svg className="absolute bottom-0 left-0 w-full h-12 text-[#FFF8E8]" viewBox="0 0 1440 48" preserveAspectRatio="none" aria-hidden="true">
                    <path fill="currentColor" d="M0 32c120-18 240-27 360-27s240 9 360 18 240 13 360 9 240-14 360-27v43H0z" />
                </svg>
            </section>

            <div className="relative max-w-md mx-auto px-4 -mt-24 sm:-mt-28 pb-16">
                <div className="bg-white rounded-3xl shadow-xl shadow-[#0D5C6E]/10 ring-1 ring-black/5 px-6 sm:px-8 pt-14 pb-8 relative animate-fade-in">
                    <Link
                        href="/"
                        className="absolute -top-10 left-1/2 -translate-x-1/2 w-20 h-20 rounded-full bg-white shadow-lg ring-4 ring-[#FFF8E8] grid place-items-center"
                        aria-label="Las Canteras Beach Volley, inicio"
                    >
                        <img src="/logo-nobg.png" alt="" className="w-14 h-14 object-contain" />
                    </Link>
                    {children}
                </div>
            </div>
        </PageShell>
    );
}

// Las piezas de formulario viven en Components/form (también las usa Mi cuenta)
export { AuthLabel, AuthInput, AuthError, AuthNotice, AuthButton, authLink, traducirEstado } from '@/Components/form';

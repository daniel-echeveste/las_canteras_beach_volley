import { forwardRef, useEffect, useRef } from 'react';
import { Icon } from '@/Components/ui';

/* ------------------------------------------------------------------ */
/*  Piezas de formulario con la estética de la web                     */
/* ------------------------------------------------------------------ */

export function AuthLabel({ htmlFor, children, className = '' }) {
    return (
        <label htmlFor={htmlFor} className={`block text-sm font-bold text-gray-800 mb-1.5 ${className}`}>
            {children}
        </label>
    );
}

export const AuthInput = forwardRef(function AuthInput({ className = '', isFocused = false, invalid = false, ...props }, ref) {
    const local = useRef();
    const input = ref || local;
    useEffect(() => {
        if (isFocused) input.current?.focus();
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    return (
        <input
            {...props}
            ref={input}
            aria-invalid={invalid || undefined}
            className={`block w-full rounded-xl px-4 py-2.5 bg-[#FFF8E8]/60 text-gray-900 placeholder:text-gray-400 shadow-sm transition-colors focus:bg-white focus:ring-2 ${
                invalid ? 'border-red-300 focus:border-red-400 focus:ring-red-200' : 'border-gray-200 focus:border-[#1CA9C9] focus:ring-[#1CA9C9]/30'
            } ${className}`}
        />
    );
});

export function AuthError({ message }) {
    return message ? <p className="mt-1.5 text-sm font-medium text-red-600">{message}</p> : null;
}

// La app está en inglés (config/app.php locale = en), así que los avisos que
// manda Laravel llegan en inglés: aquí se traducen los habituales.
const ESTADOS = {
    'We have emailed your password reset link.': 'Te hemos enviado un enlace para elegir una contraseña nueva. Revisa tu correo.',
    'We have emailed your password reset link!': 'Te hemos enviado un enlace para elegir una contraseña nueva. Revisa tu correo.',
    'Your password has been reset.': 'Tu contraseña se ha cambiado. Ya puedes entrar con ella.',
    'Your password has been reset!': 'Tu contraseña se ha cambiado. Ya puedes entrar con ella.',
};
export const traducirEstado = (s) => ESTADOS[s] || s;

/** Aviso dentro de la tarjeta (p. ej. "te hemos enviado un correo"). */
export function AuthNotice({ children, className = '' }) {
    return (
        <div className={`flex items-start gap-2.5 rounded-xl bg-[#1CA9C9]/10 px-4 py-3 text-sm font-medium text-[#0D5C6E] ${className}`}>
            <Icon name="check" className="w-5 h-5 shrink-0 text-[#1CA9C9]" />
            <span>{children}</span>
        </div>
    );
}

export function AuthButton({ className = '', disabled, full = true, children, ...props }) {
    return (
        <button
            {...props}
            disabled={disabled}
            className={`inline-flex ${full ? 'w-full' : ''} items-center justify-center gap-2 rounded-full bg-[#0D5C6E] px-6 py-3 text-sm font-bold text-white shadow-md shadow-[#0D5C6E]/20 transition-colors hover:bg-[#0A2E37] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFD369] focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed ${className}`}
        >
            {children}
        </button>
    );
}

export const authLink =
    'font-semibold text-[#0D5C6E] hover:text-[#1CA9C9] underline-offset-2 hover:underline rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1CA9C9]';

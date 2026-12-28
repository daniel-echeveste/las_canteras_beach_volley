import { Link } from '@inertiajs/react';
import { Icon, PageHero, PageShell } from '@/Components/ui';
import DeleteUserForm from './Partials/DeleteUserForm';
import UpdatePasswordForm from './Partials/UpdatePasswordForm';
import UpdateProfileInformationForm from './Partials/UpdateProfileInformationForm';
import FederadoForm from './Partials/FederadoForm';

const ROL = { admin: 'Administrador', club: 'Club', jugador: 'Jugador' };

/** Tarjeta blanca de cada apartado, con icono y título. */
export function Seccion({ icon, titulo, texto, tono = 'mar', children }) {
    const icono = tono === 'peligro' ? 'bg-red-50 text-red-500' : 'bg-[#1CA9C9]/10 text-[#1CA9C9]';
    return (
        <section className="bg-white rounded-3xl shadow-sm ring-1 ring-black/5 p-6 sm:p-8 animate-fade-in">
            <header className="flex items-start gap-3 mb-6">
                <span className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center ${icono}`}>
                    <Icon name={icon} className="w-5 h-5" />
                </span>
                <div>
                    <h2 className="text-lg font-extrabold text-gray-900">{titulo}</h2>
                    {texto && <p className="mt-0.5 text-sm text-gray-500">{texto}</p>}
                </div>
            </header>
            {children}
        </section>
    );
}

export default function Edit({ auth, mustVerifyEmail, status }) {
    const user = auth.user;
    const puntos = user.federado && user.rfevb_puntos != null ? new Intl.NumberFormat('es-ES').format(user.rfevb_puntos) : null;

    return (
        <PageShell title="Mi cuenta - Las Canteras Beach Volley">
            <PageHero
                compact
                eyebrow="Mi cuenta"
                title={`Hola, ${user.name.split(' ')[0]}`}
                subtitle="Tus datos, tu ficha de federado, tu personaje 3D y la seguridad de tu cuenta."
            >
                <div className="mt-6 flex flex-wrap gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white backdrop-blur">
                        <Icon name="users" className="w-3.5 h-3.5" />
                        {ROL[user.role] || 'Jugador'}
                    </span>
                    {user.federado && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white backdrop-blur">
                            <Icon name="check" className="w-3.5 h-3.5" />
                            Federado
                        </span>
                    )}
                    {puntos && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFD369] px-3 py-1 text-xs font-black text-[#0D5C6E]">
                            <Icon name="trophy" className="w-3.5 h-3.5" />
                            {puntos} pts{user.rfevb_puesto ? ` · n.º ${user.rfevb_puesto}` : ''}
                        </span>
                    )}
                </div>
            </PageHero>

            <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
                <Seccion icon="users" titulo="Tus datos" texto="Tu nombre y el correo con el que entras.">
                    <UpdateProfileInformationForm mustVerifyEmail={mustVerifyEmail} status={status} />
                </Seccion>

                {user.role !== 'club' && (
                    <Seccion
                        icon="trophy"
                        titulo="Jugador federado"
                        texto="Enlaza tu ficha del ranking RFEVB y tus puntos se verán junto a tu nombre. Se actualizan cada día."
                    >
                        <FederadoForm />
                    </Seccion>
                )}

                <Seccion icon="cube" titulo="Tu personaje 3D" texto="Cómo apareces en la playa 3D: jugando en las pistas o mirando los partidos.">
                    <Link
                        href={route('avatar.edit')}
                        className="inline-flex items-center gap-2 rounded-full bg-[#0D5C6E] px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-[#0D5C6E]/20 hover:bg-[#0A2E37] transition-colors"
                    >
                        {user.personaje ? 'Editar mi personaje' : 'Crear mi personaje'}
                        <Icon name="arrowRight" className="w-4 h-4" />
                    </Link>
                </Seccion>

                <Seccion icon="lock" titulo="Contraseña" texto="Usa una contraseña larga y que no uses en otras webs.">
                    <UpdatePasswordForm />
                </Seccion>

                <Seccion icon="x" tono="peligro" titulo="Borrar la cuenta" texto="Se borran tu cuenta y todos sus datos para siempre.">
                    <DeleteUserForm />
                </Seccion>
            </main>
        </PageShell>
    );
}

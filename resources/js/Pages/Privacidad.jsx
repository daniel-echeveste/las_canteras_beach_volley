import React from "react";
import { PageShell, PageHero } from "@/Components/ui";

/*
 * Política de privacidad de la web y de las apps Android
 * («Las Canteras Beach Volley» y «LCBV-Autorrecorte de vídeos»).
 * Google Play exige una URL pública con este texto: /privacidad
 */

const CORREO = "lascanterasbeachvolley@lascanterasbeachvolley.com";

function Seccion({ id, titulo, children }) {
    return (
        <section id={id} className="scroll-mt-24">
            <h2 className="text-2xl font-bold text-[#0A2E37] mb-3">{titulo}</h2>
            <div className="space-y-3 text-gray-700 leading-relaxed">{children}</div>
        </section>
    );
}

export default function Privacidad() {
    return (
        <PageShell title="Política de privacidad">
            <PageHero
                eyebrow="Legal"
                title="Política de privacidad"
                subtitle="Qué datos tratamos en la web y en nuestras apps, para qué y cómo puedes ejercer tus derechos."
                compact
            />
            <main className="max-w-3xl mx-auto px-4 sm:px-6 py-14 space-y-12">
                <p className="text-sm text-gray-500">Última actualización: 3 de diciembre de 2026</p>

                <Seccion id="responsable" titulo="Responsable">
                    <p>
                        Las Canteras Beach Volley (Las Palmas de Gran Canaria). Contacto:{" "}
                        <a className="text-[#127F98] underline" href={`mailto:${CORREO}`}>{CORREO}</a>.
                    </p>
                </Seccion>

                <Seccion id="web" titulo="Web lascanterasbeachvolley.com y app «Las Canteras Beach Volley»">
                    <p>
                        La app de Android «Las Canteras Beach Volley» muestra esta misma web, así que todo lo de este
                        apartado se aplica también a la app.
                    </p>
                    <ul className="list-disc pl-6 space-y-2">
                        <li>
                            <strong>Cuenta de usuario (opcional).</strong> Si te registras, guardamos tu nombre, tu
                            correo, el tipo de cuenta (club o jugador) y tu contraseña cifrada. Los usamos para que
                            puedas iniciar sesión, confirmar tu correo y usar las herramientas. Puedes borrar tu cuenta en
                            cualquier momento desde «Perfil».
                        </li>
                        <li>
                            <strong>Cookies técnicas.</strong> Usamos las cookies imprescindibles para la sesión y la
                            seguridad de los formularios.
                        </li>
                        <li>
                            <strong>Publicidad.</strong> Algunas páginas muestran anuncios de Google AdSense. Google
                            puede usar cookies para mostrarlos y medirlos; más información en{" "}
                            <a className="text-[#127F98] underline" href="https://policies.google.com/technologies/ads?hl=es" target="_blank" rel="noreferrer">
                                las políticas de Google
                            </a>.
                        </li>
                        <li>
                            <strong>Servicios externos.</strong> La previsión del tiempo se obtiene de Open-Meteo y
                            algunas páginas incluyen contenidos de terceros, como webcams o redes sociales. Esos
                            servicios reciben los datos técnicos de tu conexión al cargarlos.
                        </li>
                    </ul>
                </Seccion>

                <Seccion id="recorte" titulo="Herramienta de recorte y app «LCBV-Autorrecorte de vídeos»">
                    <ul className="list-disc pl-6 space-y-2">
                        <li>
                            <strong>Tus vídeos no salen de tu dispositivo.</strong> El programa de ordenador
                            (LCBV-Herramienta de Recorte) y la app de Android analizan y recortan los vídeos en tu propio
                            ordenador o móvil. Los resultados se guardan allí: en la carpeta que elijas o en la galería y
                            en Descargas del móvil.
                        </li>
                        <li>
                            <strong>Correcciones (opcionales).</strong> Si después de un recorte marcas clips erróneos
                            y pulsas «Enviar correcciones», se envían las señales numéricas que se calcularon del
                            partido: el movimiento en 48 zonas de la imagen y el volumen, los golpes y el silbato del
                            sonido, 10 veces por segundo. También se envían los tiempos de los clips, tus marcas, tu
                            comentario, la versión del programa y, en la app, el modelo del móvil. A partir de estas
                            señales no se puede reconstruir la imagen ni el sonido. Solo se usan para mejorar el detector
                            de puntos y no se ceden a terceros. Si las envías desde la web, quedan asociadas a tu cuenta;
                            desde la app son anónimas.
                        </li>
                        <li>
                            <strong>Permisos de la app.</strong> Internet (solo para enviar las correcciones),
                            notificaciones (progreso del recorte) y servicio en primer plano (para seguir trabajando con
                            la pantalla apagada). La app solo accede a los vídeos que eliges tú.
                        </li>
                    </ul>
                </Seccion>

                <Seccion id="derechos" titulo="Conservación y derechos">
                    <p>
                        Conservamos los datos de la cuenta mientras la mantengas activa y las correcciones mientras sean
                        útiles para mejorar la herramienta. Puedes pedir el acceso, la rectificación o la supresión de
                        tus datos, u oponerte a su tratamiento, escribiendo a{" "}
                        <a className="text-[#127F98] underline" href={`mailto:${CORREO}`}>{CORREO}</a>. Para borrar una
                        corrección enviada desde la app, indica la fecha y la hora del envío. También puedes reclamar
                        ante la Agencia Española de Protección de Datos (aepd.es).
                    </p>
                    <p>No vendemos datos ni los usamos para tomar decisiones automatizadas sobre ti.</p>
                </Seccion>

                <Seccion id="eliminar-datos" titulo="Cómo pedir que eliminemos tus datos">
                    <p>
                        Esto se aplica a las apps «LCBV-Autorrecorte de vídeos» y «Las Canteras Beach Volley» y a la web,
                        todas de Las Canteras Beach Volley.
                    </p>
                    <h3 className="text-lg font-semibold text-[#0A2E37]">Correcciones enviadas desde LCBV-Autorrecorte</h3>
                    <ol className="list-decimal pl-6 space-y-2">
                        <li>
                            Escribe a <a className="text-[#127F98] underline" href={`mailto:${CORREO}`}>{CORREO}</a> con
                            el asunto «Eliminar correcciones».
                        </li>
                        <li>
                            Indica la fecha y la hora aproximadas de cada envío y el modelo de tu móvil (las correcciones
                            son anónimas y así las encontramos).
                        </li>
                        <li>Te confirmaremos por correo cuando estén eliminadas.</li>
                    </ol>
                    <h3 className="text-lg font-semibold text-[#0A2E37]">Cuenta de la web y de la app Las Canteras Beach Volley</h3>
                    <ol className="list-decimal pl-6 space-y-2">
                        <li>Inicia sesión, entra en «Perfil» y usa el botón de eliminar la cuenta, al final de la página, o</li>
                        <li>
                            escribe a <a className="text-[#127F98] underline" href={`mailto:${CORREO}`}>{CORREO}</a> desde
                            el correo de tu cuenta con el asunto «Eliminar cuenta».
                        </li>
                    </ol>
                    <h3 className="text-lg font-semibold text-[#0A2E37]">Qué se elimina y qué se conserva</h3>
                    <ul className="list-disc pl-6 space-y-2">
                        <li>
                            <strong>Se elimina:</strong> las señales numéricas, las marcas, los tiempos y el comentario de
                            las correcciones; y, si borras la cuenta, tu nombre, correo, contraseña y las correcciones
                            asociadas a ella.
                        </li>
                        <li>
                            <strong>Plazo:</strong> como máximo 30 días desde tu solicitud. No guardamos copias después.
                        </li>
                        <li>
                            <strong>Se conserva:</strong> los modelos del detector ya entrenados, que no contienen datos
                            personales ni permiten recuperar tus correcciones. Los resultados de liga o ranking publicados
                            pueden mantenerse sin tus datos de cuenta.
                        </li>
                    </ul>
                </Seccion>
            </main>
        </PageShell>
    );
}

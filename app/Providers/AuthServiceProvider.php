<?php

namespace App\Providers;

// use Illuminate\Support\Facades\Gate;
use Illuminate\Auth\Notifications\VerifyEmail;
use Illuminate\Foundation\Support\Providers\AuthServiceProvider as ServiceProvider;
use Illuminate\Notifications\Messages\MailMessage;

class AuthServiceProvider extends ServiceProvider
{
    /**
     * The model to policy mappings for the application.
     *
     * @var array<class-string, class-string>
     */
    protected $policies = [
        //
    ];

    /**
     * Register any authentication / authorization services.
     */
    public function boot(): void
    {
        // Correo de confirmación de cuenta, en español
        VerifyEmail::toMailUsing(function (object $notifiable, string $url) {
            return (new MailMessage)
                ->subject('Confirma tu correo - Las Canteras Beach Volley')
                ->greeting('¡Hola '.$notifiable->name.'!')
                ->line('Gracias por registrarte en Las Canteras Beach Volley.')
                ->line('Pulsa el botón para confirmar tu dirección de correo y activar tu cuenta.')
                ->action('Confirmar correo', $url)
                ->line('El enlace caduca en 60 minutos. Si no has creado ninguna cuenta, puedes ignorar este mensaje.')
                ->salutation('Un saludo, Las Canteras Beach Volley');
        });
    }
}

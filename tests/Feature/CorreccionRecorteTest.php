<?php

namespace Tests\Feature;

use App\Models\CorreccionRecorte;
use App\Models\User;
use Illuminate\Support\Facades\Schema;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;
use ZipArchive;

/**
 * Ejecutar con una base de datos de prueba, por ejemplo:
 *   DB_CONNECTION=sqlite DB_DATABASE=:memory: php artisan test --filter=CorreccionRecorteTest
 * (Las migraciones antiguas del proyecto no se pueden ejecutar desde cero, así
 * que se crean solo las tablas que hacen falta.)
 */
class CorreccionRecorteTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        if (config('database.default') !== 'sqlite') {
            $this->markTestSkipped('Ejecutar con DB_CONNECTION=sqlite DB_DATABASE=:memory:');
        }
        foreach ([
            '2014_10_12_000000_create_users_table.php',
            '2026_12_01_000000_add_role_to_users_table.php',
            '2026_12_03_000000_create_correcciones_recorte_table.php',
        ] as $m) {
            (require database_path('migrations/'.$m))->up();
        }
    }

    /** Un .npz falso (zip con un .npy) como el que envían la app y la web. */
    private function senales(): UploadedFile
    {
        $tmp = tempnam(sys_get_temp_dir(), 'npz');
        $zip = new ZipArchive();
        $zip->open($tmp, ZipArchive::OVERWRITE);
        $zip->addFromString('mov_frac.npy', "\x93NUMPY\x01\x00prueba");
        $zip->close();

        return new UploadedFile($tmp, 'senales.npz', 'application/octet-stream', null, true);
    }

    private function datos(array $extra = []): string
    {
        return json_encode(array_merge([
            'version_app' => '1.0.0',
            'modo' => 'con-silbato',
            'duracion' => 1500,
            'empieza_en' => 0,
            'margenes' => ['antes' => 0, 'despues' => 1],
            'rallies' => [
                ['inicio' => 10, 'fin' => 20, 'confianza' => 0.9, 'estado' => 'ok'],
                ['inicio' => 40, 'fin' => 45, 'confianza' => 0.7, 'estado' => 'falso'],
                ['inicio' => 60, 'fin' => 70, 'confianza' => 0.8, 'estado' => 'ajustado', 'inicio_corregido' => 59, 'fin_corregido' => 72],
            ],
            'faltan' => [['inicio' => 100, 'fin' => 110]],
            'comentario' => '<b>Pase</b> de balón',
        ], $extra));
    }

    private function admin(): User
    {
        $u = User::factory()->create();
        $u->forceFill(['role' => 'admin', 'email_verified_at' => now()])->save();

        return $u;
    }

    public function test_la_app_android_envia_una_correccion(): void
    {
        Storage::fake('local');
        $r = $this->post('/api/recortes/correcciones', ['datos' => $this->datos(), 'senales' => $this->senales()]);

        $r->assertCreated()->assertJson(['ok' => true]);
        $c = CorreccionRecorte::first();
        $this->assertSame('android', $c->origen);
        $this->assertNull($c->user_id);
        $this->assertSame(3, $c->n_rallies);
        $this->assertSame(1, $c->n_falsos);
        $this->assertSame(1, $c->n_ajustes);
        $this->assertSame(1, $c->n_faltan);
        $this->assertSame('Pase de balón', json_decode($c->datos, true)['comentario']);
        Storage::disk('local')->assertExists($c->archivo);
    }

    public function test_rechaza_archivos_que_no_son_npz(): void
    {
        Storage::fake('local');
        $falso = UploadedFile::fake()->createWithContent('senales.npz', 'esto no es un zip');
        $this->postJson('/api/recortes/correcciones', ['datos' => $this->datos(), 'senales' => $falso])
            ->assertStatus(422);
        $this->postJson('/api/recortes/correcciones', ['datos' => '{"x":1}', 'senales' => $this->senales()])
            ->assertStatus(422);
        $this->assertSame(0, CorreccionRecorte::count());
    }

    public function test_la_web_requiere_sesion_y_guarda_el_usuario(): void
    {
        Storage::fake('local');
        $this->post('/herramientas/recortar-videos/correcciones', ['datos' => $this->datos(), 'senales' => $this->senales()])
            ->assertRedirect('/login');

        $u = User::factory()->create();
        $u->forceFill(['role' => 'jugador', 'email_verified_at' => now()])->save();
        $this->actingAs($u)
            ->post('/herramientas/recortar-videos/correcciones', ['datos' => $this->datos(), 'senales' => $this->senales()])
            ->assertCreated();
        $this->assertSame($u->id, CorreccionRecorte::first()->user_id);
        $this->assertSame('pc', CorreccionRecorte::first()->origen);
    }

    public function test_solo_los_admins_ven_y_descargan_las_correcciones(): void
    {
        Storage::fake('local');
        $this->post('/api/recortes/correcciones', ['datos' => $this->datos(), 'senales' => $this->senales()]);

        $jugador = User::factory()->create();
        $this->actingAs($jugador)->get('/admin/correcciones')->assertForbidden();

        $admin = $this->admin();
        $this->actingAs($admin)->get('/admin/correcciones')->assertOk();
        $r = $this->actingAs($admin)->get('/admin/correcciones/descargar');
        $r->assertOk();
        $zip = new ZipArchive();
        $this->assertTrue($zip->open($r->baseResponse->getFile()->getPathname()) === true);
        $this->assertNotFalse($zip->locateName('00001.json'));
        $this->assertNotFalse($zip->locateName('00001.npz'));
    }
}

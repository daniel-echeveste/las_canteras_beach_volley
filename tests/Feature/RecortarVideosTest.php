<?php

namespace Tests\Feature;

use Tests\TestCase;

class RecortarVideosTest extends TestCase
{
    public function test_la_herramienta_es_publica(): void
    {
        $this->get('/herramientas/recortar-videos')
            ->assertOk()
            ->assertInertia(fn ($page) => $page->component('VideoCutter/Index')->has('agente'));
    }
}

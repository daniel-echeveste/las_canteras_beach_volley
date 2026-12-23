<?php

namespace App\Http\Controllers;

use App\Models\Post;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;

class BlogController extends Controller
{
    public function index(Request $request)
    {
        $query = Post::where('is_published', true)->latest();

        if ($request->has('type') && in_array($request->type, ['noticia', 'evento', 'torneo'])) {
            $query->where('post_type', $request->type);
        }

        $posts = $query->get();

        $adSettings = \App\Models\Setting::whereIn('key', ['show_ads', 'ad_frequency', 'ad_slot', 'ad_client_id'])
            ->pluck('value', 'key');

        return Inertia::render('Blog', [
            'posts' => $posts,
            'filters' => $request->only(['type']),
            'adSettings' => [
                'show_ads' => $adSettings['show_ads'] ?? '0',
                'ad_frequency' => (int) ($adSettings['ad_frequency'] ?? 3),
                'ad_slot' => $adSettings['ad_slot'] ?? '',
                'ad_client_id' => $adSettings['ad_client_id'] ?? '',
            ],
        ]);
    }

    /** Lista de posts para la experiencia 3D (sin el contenido completo). */
    public function data()
    {
        $posts = Post::where('is_published', true)->latest()->get()->map(fn (Post $p) => [
            'id' => $p->id,
            'slug' => $p->slug,
            'title' => $p->title,
            'post_type' => $p->post_type,
            'image_path' => $p->image_path,
            'created_at' => $p->created_at?->toIso8601String(),
            'event_date' => $p->event_date?->toIso8601String(),
            'tournament_date' => $p->tournament_date?->toIso8601String(),
            'excerpt' => Str::limit(trim(preg_replace('/\s+/', ' ', html_entity_decode(strip_tags($p->content ?? '')))), 160),
        ]);

        return response()->json(['posts' => $posts]);
    }

    /** Un post completo para leerlo dentro de la experiencia 3D. */
    public function postData($slug)
    {
        $post = Post::where('slug', $slug)->where('is_published', true)->firstOrFail();

        return response()->json(['post' => $post]);
    }

    public function show($slug)
    {
        $post = Post::where('slug', $slug)->where('is_published', true)->firstOrFail();
        return Inertia::render('Post', [
            'post' => $post
        ]);
    }
}

<?php

namespace App\Support;

/**
 * Comprueba que un nombre público no contenga palabras prohibidas
 * (lista en config/palabras_prohibidas.php).
 */
class FiltroNombres
{
    public static function esValido(?string $nombre): bool
    {
        if ($nombre === null || trim($nombre) === '') {
            return true;
        }
        $texto = self::normalizar($nombre);
        foreach (config('palabras_prohibidas.permitidas', []) as $ok) {
            $texto = str_replace(self::normalizar($ok), '·', $texto);
        }
        foreach (config('palabras_prohibidas.prohibidas', []) as $mala) {
            $mala = self::normalizar($mala);
            if ($mala !== '' && str_contains($texto, $mala)) {
                return false;
            }
        }

        return true;
    }

    /** minúsculas, sin tildes (pero con ñ), sin leet, sin signos y sin letras repetidas. */
    public static function normalizar(string $s): string
    {
        $s = mb_strtolower($s, 'UTF-8');
        $s = strtr($s, [
            'á' => 'a', 'à' => 'a', 'ä' => 'a', 'â' => 'a', 'é' => 'e', 'è' => 'e', 'ë' => 'e', 'ê' => 'e',
            'í' => 'i', 'ì' => 'i', 'ï' => 'i', 'î' => 'i', 'ó' => 'o', 'ò' => 'o', 'ö' => 'o', 'ô' => 'o',
            'ú' => 'u', 'ù' => 'u', 'ü' => 'u', 'û' => 'u', 'ç' => 'c',
            '0' => 'o', '1' => 'i', '3' => 'e', '4' => 'a', '5' => 's', '7' => 't', '@' => 'a', '$' => 's',
        ]);
        $s = preg_replace('/[^a-zñ]+/u', '', $s);

        return preg_replace('/(.)\1+/u', '$1', $s);
    }
}

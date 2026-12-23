<?php

/*
 * Palabras que no se pueden usar en los nombres públicos (p. ej. el nombre del
 * personaje en la playa 3D). Ver App\Support\FiltroNombres.
 *
 * - Se comparan sin mayúsculas, sin tildes, sin espacios ni signos, juntando
 *   letras repetidas ("puuuta" → "puta") y deshaciendo el "leet" (0→o, 1→i,
 *   3→e, 4→a, 5→s, 7→t, @→a, $→s), así que basta con escribirlas en minúscula
 *   y sin tildes. La ñ se respeta.
 * - Se buscan DENTRO del nombre ("superputa" se bloquea). Si una palabra normal
 *   contiene una prohibida, añádela a "permitidas" (p. ej. "penelope").
 */
return [
    'prohibidas' => [
        // insultos y tacos en español
        'puta', 'puto', 'putita', 'puton', 'hijoputa', 'hijodeputa', 'hdp', 'gilipolla', 'cabron', 'cabrona',
        'maricon', 'marica', 'bollera', 'travelo', 'mierda', 'coño', 'polla', 'joder', 'jodete', 'follar', 'follador',
        'zorra', 'guarra', 'idiota', 'imbecil', 'subnormal', 'retrasado', 'mongolo', 'malparido',
        'pendejo', 'verga', 'chingad', 'culero', 'culo', 'teta', 'pene', 'vagina', 'chocho', 'mamon', 'mamada',
        'cagon', 'ojete', 'pajillero', 'pajero', 'capullo', 'soplapolla', 'comemierda', 'tonto del culo',
        'negrata', 'sudaca', 'panchito', 'porno', 'violador', 'pedofilo', 'nazi', 'hitler', 'franco vive',
        // en inglés
        'fuck', 'shit', 'bitch', 'cunt', 'dick', 'cock', 'pussy', 'nigger', 'nigga', 'faggot', 'whore', 'slut',
        'asshole', 'bastard', 'porn', 'retard', 'rapist',
        // nombres reservados (para que nadie se haga pasar por la organización)
        'admin', 'administrador', 'moderador', 'oficial', 'lascanteras', 'canterasbeach',
    ],

    // palabras normales que contienen alguna prohibida
    'permitidas' => [
        'penelope', 'penedes', 'diputad', 'disputa', 'computa', 'computo', 'reputa', 'imputa', 'imputo', 'amputa',
        'calculo', 'articulo', 'vinculo', 'circulo', 'cubiculo', 'ridiculo', 'vehiculo', 'musculo', 'espectaculo',
        'obstaculo', 'oraculo', 'versiculo', 'hancock', 'cocktail', 'peacock', 'dickens', 'dickson', 'scunthorpe',
        'nazir', 'nazim', 'esperanza', 'polanco', 'napoles',
    ],
];

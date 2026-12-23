-- ---------------------------------------------------------------------------
-- Personaje 3D de los usuarios (migración 2026_12_23_000000_add_personaje_to_users_table).
-- Ejecutar UNA vez en phpMyAdmin (pestaña SQL), con la base de datos de la web seleccionada.
--
-- Añade dos columnas a `users` y marca la migración como hecha en la tabla
-- `migrations`, para que un futuro `php artisan migrate` no intente repetirla.
-- (No toca la columna `avatar`, que es la foto de perfil.)
-- ---------------------------------------------------------------------------

ALTER TABLE `users`
  ADD COLUMN `personaje` JSON NULL AFTER `role`,
  ADD COLUMN `personaje_publico` TINYINT(1) NOT NULL DEFAULT 1 AFTER `personaje`;

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_23_000000_add_personaje_to_users_table', COALESCE(MAX(`batch`), 0) + 1
FROM `migrations`;

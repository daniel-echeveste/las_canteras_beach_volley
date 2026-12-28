-- ---------------------------------------------------------------------------
-- Jugadores federados (migración 2026_12_28_000000_add_federado_to_users_table).
-- Ejecutar UNA vez en phpMyAdmin (pestaña SQL), con la base de datos de la web seleccionada.
--
-- Añade las columnas a `users` y marca la migración como hecha en la tabla
-- `migrations`, para que un futuro `php artisan migrate` no intente repetirla.
-- Necesita que antes se haya ejecutado personaje_usuarios.sql.
-- ---------------------------------------------------------------------------

ALTER TABLE `users`
  ADD COLUMN `federado` TINYINT(1) NOT NULL DEFAULT 0 AFTER `personaje_publico`,
  ADD COLUMN `rfevb_id` INT UNSIGNED NULL AFTER `federado`,
  ADD COLUMN `rfevb_nombre` VARCHAR(255) NULL AFTER `rfevb_id`,
  ADD COLUMN `rfevb_genero` VARCHAR(1) NULL AFTER `rfevb_nombre`,
  ADD COLUMN `rfevb_puntos` INT UNSIGNED NULL AFTER `rfevb_genero`,
  ADD COLUMN `rfevb_puesto` INT UNSIGNED NULL AFTER `rfevb_puntos`,
  ADD COLUMN `rfevb_actualizado_at` TIMESTAMP NULL AFTER `rfevb_puesto`;

INSERT INTO `migrations` (`migration`, `batch`)
SELECT '2026_12_28_000000_add_federado_to_users_table', COALESCE(MAX(`batch`), 0) + 1
FROM `migrations`;

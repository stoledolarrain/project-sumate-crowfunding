-- Crear base de datos
CREATE DATABASE IF NOT EXISTS gateway CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE gateway;

-- Crear tabla pagos
CREATE TABLE IF NOT EXISTS pagos (
  id CHAR(36) PRIMARY KEY COMMENT 'UUID del pago',
  fechaRegistro DATETIME NOT NULL COMMENT 'Fecha y hora de creación del pago',
  monto DECIMAL(10,2) NOT NULL COMMENT 'Monto del pago',
  estado VARCHAR(20) NOT NULL COMMENT 'Estado del pago (PENDING, CONFIRMED, etc.)',
  fechaPago DATETIME NULL COMMENT 'Fecha y hora de confirmación del pago',
  notificado TINYINT(1) NOT NULL DEFAULT 0 COMMENT '1 cuando el comercio ya recibió el aviso de confirmación'
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
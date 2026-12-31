# Súmate - Plataforma de Crowdfunding

Súmate es una aplicación web de financiamiento colectivo. Permite a los usuarios publicar proyectos, recibir donaciones mediante un código QR y seguir el avance de cada campaña hasta alcanzar su meta.

Fue desarrollada como proyecto académico para la materia Ingeniería Web I, con el objetivo de aplicar conceptos fundamentales del desarrollo web: diseño de interfaces, lógica de negocio y manejo de datos.

## Funcionalidades

**Visitantes**

- Explorar los proyectos publicados y ver su detalle, incluidos los donantes.
- Registrarse y activar la cuenta mediante un enlace enviado por correo (simulado).

**Usuarios registrados**

- Crear y editar proyectos con hasta cuatro imágenes.
- Enviar proyectos a revisión y, una vez publicados, iniciar, pausar o reanudar la campaña.
- Donar a proyectos mediante un código QR.
- Consultar el historial de donaciones realizadas.
- Guardar proyectos en favoritos.

**Administradores**

- Aprobar, observar o rechazar proyectos.
- Gestionar las cuentas de administrador.

## Tecnologías

| Componente | Tecnología |
| --- | --- |
| Frontend | HTML, CSS y JavaScript |
| Backend | Node.js 22 y Express 5 |
| Pasarela de pagos simulada | Node.js 22 y Express 4 |
| Base de datos | MySQL 8.0 |
| Seguridad | bcrypt, JSON Web Tokens y webhooks firmados con HMAC-SHA256 |
| Entorno de ejecución | Docker y Docker Compose |

## Requisitos previos

- [Git](https://git-scm.com/)
- [Docker Desktop](https://www.docker.com/products/docker-desktop/), o Docker Engine con Docker Compose
- Puertos 3000, 3001 y 3307 disponibles

No es necesario instalar Node.js ni MySQL, ya que ambos se ejecutan dentro de los contenedores.

## Instalación y ejecución

1. Clonar el repositorio e ingresar a la carpeta:

   ```bash
   git clone https://github.com/stoledolarrain/project-sumate-crowfunding.git
   cd project-sumate-crowfunding
   ```

2. Construir e iniciar los servicios:

   ```bash
   docker compose up --build
   ```

   La primera ejecución puede tardar algunos minutos. Las bases de datos se crean automáticamente con datos de ejemplo.

3. Abrir la aplicación en el navegador:

   | Servicio | Dirección |
   | --- | --- |
   | Aplicación web | http://localhost:3000 |
   | Pasarela de pagos | http://localhost:3001 |
   | MySQL | `localhost:3307` (usuario `root`, contraseña `root`) |

Si el proyecto ya se había ejecutado con una versión anterior, usar `docker compose up --build -V` para renovar también las dependencias instaladas. La base de datos existente se actualiza automáticamente al arrancar.

### Variables de entorno

El proyecto funciona sin configuración adicional en un entorno local. Los secretos que trae por defecto son públicos, por lo que en cualquier otro caso se deben reemplazar: copiar `.env.example` a `.env` y completar `JWT_SECRET` y `WEBHOOK_SECRET` con valores aleatorios.

### Detener y volver a iniciar el proyecto

Para detenerlo, conservando los datos registrados:

```bash
docker compose down
```

Para volver a iniciarlo:

```bash
docker compose up -d
```

Para eliminar también los datos y volver al estado inicial en el siguiente arranque:

```bash
docker compose down -v
```

## Cuentas de prueba

| Rol | Correo | Contraseña |
| --- | --- | --- |
| Administrador | admin@sumate.com | 123456 |
| Usuario | jcgm@crowfunding.com | 123456 |

Al registrar una cuenta nueva, el correo de activación no llega a una bandeja real. El enlace para visualizarlo aparece en los registros de la aplicación:

```bash
docker compose logs app
```

## Cómo probar una donación

1. Iniciar sesión en http://localhost:3000 y elegir un proyecto con la campaña activa.
2. Indicar el monto a donar. Se mostrará un código QR junto con un código de pago.
3. Copiar el código de pago, abrir la pasarela en http://localhost:3001 e ingresarlo manualmente. También es posible escanear el QR con la cámara.
4. Confirmar el pago. La aplicación detecta la confirmación en unos segundos y actualiza el monto recaudado. La donación aparece en "Mis Donaciones" y en el detalle del proyecto.

El código de pago vence a los 15 minutos.

Los pagos son simulados; no se realiza ninguna transacción real.

## Estructura del proyecto

```text
.
├── db/                  Scripts de creación de las bases de datos y datos de ejemplo
├── gateway/             Pasarela de pagos simulada
│   ├── public/          Interfaz para consultar y confirmar pagos
│   └── src/             API de pagos
├── src/                 Aplicación principal
│   ├── config/          Variables de entorno
│   ├── controllers/     Lógica de negocio y consultas SQL
│   ├── dbConnection/    Conexión y migraciones de la base de datos
│   ├── middlewares/     Sesión, permisos y manejo de errores
│   ├── public/          Frontend e imágenes subidas
│   ├── routes/          Rutas de la API
│   └── utils/           Contraseñas, firma de webhooks y carga de archivos
├── docker-compose.yml   Definición de los servicios
└── Dockerfile           Imagen de la aplicación principal
```

## Seguridad

- Las contraseñas se almacenan cifradas con bcrypt.
- La sesión se mantiene con un JWT en una cookie `HttpOnly`, y los permisos se verifican en el servidor.
- La pasarela firma cada aviso de pago. La aplicación rechaza los avisos sin firma válida y no registra dos veces un mismo pago.
- Las donaciones se registran dentro de una transacción de base de datos.

## Alcance

Este proyecto tiene fines exclusivamente académicos y no está preparado para producción. Entre otras limitaciones, los pagos y los correos son simulados, y no hay límite de intentos de inicio de sesión.

## Autor

**Samir Toledo**<br>
Carrera de Ingeniería de Sistemas

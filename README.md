# Mia TSP

Organiza tus tareas, sincroniza tus conjuntos y planifica tu agenda. Interfaz responsive con tema oscuro por defecto y tema claro opcional.

## Funcionalidades actuales

- **Proyectos** que agrupan conjuntos de tareas: crear, editar, eliminar y ver cuántos conjuntos y tareas contienen.
- Invitaciones **a nivel de proyecto** con permiso de edición o solo lectura: el permiso se hereda por todos los conjuntos y tareas del proyecto. Se mantiene además la invitación individual a un conjunto concreto.
- Conjuntos personales y compartidos con título y descripción; crear, editar, eliminar y ver el número de tareas.
- Tareas con descripción, fechas de inicio y límite, prioridad, estado y subtareas.
- Vistas de lista, calendario mensual, Kanban (arrastrar tareas), cronograma semanal y estadísticas, todas basadas en los mismos datos.
- Seleccionar un día del calendario muestra su agenda en el panel izquierdo; al navegar entre meses se muestra la agenda del mes visible.
- Cuentas con contraseña cifrada y sesiones mediante cookies HTTP-only. Demo compartida accesible sin registro.
- **Sesión persistente hasta diez años**: cerrar y volver a abrir la app no cierra la sesión. Solo termina al cerrar sesión manualmente, borrar los datos del sitio o alcanzar su vencimiento.
- Invitaciones por correo con enlace para compartir. Un usuario existente obtiene acceso de inmediato; otro lo recibe al registrarse o entrar con **el mismo correo**. No se envían emails automáticamente.
- Permisos **por conjunto**: propietario, editor o solo lectura. Cada operación se comprueba también en la API.
- Sincronización inmediata entre vistas, SSE entre sesiones del mismo servicio, BroadcastChannel entre pestañas y actualización periódica como respaldo.
- Notificaciones dentro de la aplicación. Upstash Redis opcional para limitación de intentos de autenticación y contadores de cambios.
- Aplicación web instalable en Android desde Chrome: usa **Instalar app en Android** en el menú de cuenta o el menú ⋮ del navegador. La instalación requiere acceder al sitio por HTTPS.
- También se distribuye como APK firmado en `public/mia-tsp.apk`, para descargarlo y compartirlo por WhatsApp. En Android se debe autorizar la instalación desde esa aplicación.
- El APK permite configurar un **PIN de desbloqueo de cuatro dígitos** después de iniciar sesión, protegido con Android Keystore. La PWA instalada también permite configurar su propio PIN, guardado de forma local; ambas opciones mantienen la sesión iniciada y bloquean solo la app instalada, no una pestaña normal del navegador.

## Poner en marcha

1. `npm install`
2. Configura `.env` a partir de `.env.example`. Durante desarrollo puedes usar una base PostgreSQL local; en producción configura la URL del **Session pooler de Supabase** con SSL.
3. Aplica el esquema: `npx drizzle-kit push` (usa `DIRECT_URL` si está definida; en caso contrario `DATABASE_URL`).
4. Inicia: `npm run dev`.
5. Abre la aplicación para iniciar sesión o crear una cuenta y acceder a tu espacio privado.

### Despliegue con contenedor

`docker compose up --build` inicia únicamente el servicio de aplicación. PostgreSQL y Redis **no** se ejecutan en Compose: utiliza Supabase y Upstash como servicios externos. La misma imagen Docker puede desplegarse en Render, Koyeb o Leapcell; expón el puerto `3000`, configura `DATABASE_URL`, `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN`, y usa `/api/health` como health check. Aplica el esquema antes del primer despliegue. Redis es opcional para desarrollo, pero se recomienda configurar Upstash en producción.

Para regenerar el APK firmado, ejecuta `powershell -ExecutionPolicy Bypass -File android/build-android.ps1`. La clave y su contraseña están en `android/signing/`, excluidas de Git y de la imagen web; conserva una copia segura para poder firmar futuras actualizaciones.

La aplicación web actual combina frontend y API en un servicio Next.js + React + TypeScript + Tailwind CSS + Drizzle ORM, de acuerdo con la base ejecutable de este repositorio. La arquitectura separada React/Vite + NestJS + Prisma indicada en la planificación **no está implementada** en este repositorio. Tampoco existe aún el paquete Capacitor: el sitio responsive sirve de base para la futura aplicación Android/iOS.

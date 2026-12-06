# Usuarios y roles

La ruta `/usuarios` presenta la administración inicial de cuentas y roles de
la plataforma.

## Acceso

La pantalla se muestra únicamente a usuarios con el rol de Keycloak
`operations-administrator`. Esta validación controla la experiencia del
frontend; el backend debe validar los permisos de cada endpoint.

La pestaña **Matriz de permisos** presenta la matriz fija del MVP, definida en
`src/config/permissionMatrix.ts`. Es una vista de solo lectura y no consulta ni
modifica la API. La misma configuración determina la navegación, las rutas
protegidas y las acciones disponibles. Los roles del MVP son Operations
administrator, Sales / Customer Success y Guest; cualquier rol o pantalla que
no esté definido queda denegado.

## Comportamiento disponible

- Lista de usuarios con nombre, correo, rol, estado y último acceso.
- Paginación preparada para 25 registros por página.
- Drawer vertical para crear usuarios, respetando la barra superior e inferior.
- Validación de nombre, correo y rol antes de enviar el formulario.
- Mensajes para correo duplicado, falta de permisos y proveedor no disponible.
- Edición de nombre y rol con fecha y autor de creación, control de versión y
  errores de validación/concurrencia.
- Al cambiar a NPD Lead sin registro de empleado, captura N°, género, posición,
  modalidad, fecha de inicio y estado; permite confirmar una vinculación que
  devuelve el backend.
- Si se cambia el rol del administrador actual, conserva un mensaje para
  mostrarlo al volver a iniciar sesión.
- No incluye la eliminación de usuarios.

## Integración API

La pantalla usa `usersApi`. Por defecto utiliza el cliente HTTP para evitar
mostrar datos falsos en producción. Para usar datos mock en desarrollo se debe
configurar:

```text
VITE_USE_MOCK_API=true
```

Los endpoints esperados pertenecen al módulo `access`:

```text
GET  /api/v1/access/users
GET  /api/v1/access/users/{id}
POST /api/v1/access/users
PUT  /api/v1/access/users/{id}
```

La implementación pasa siempre por `apiFetch('access', ...)` y no guarda
credenciales ni tokens en el navegador.

## Limitaciones conocidas

La edición solo envía los campos admitidos por `PUT /users/{id}`. Los datos
del registro vinculado se muestran desde Recursos, pero no se editan aquí.
La eliminación de usuarios no forma parte de esta pantalla.

El backend `develop` actual todavía devuelve `NPD_LEAD_WITHOUT_EMPLOYEE` para
cualquier edición de un NPD Lead sin empleado, incluso si se envían los datos
de empleado, y al confirmar una coincidencia solo por N° no vuelve a localizar
el registro si el correo no coincide. Esos dos casos necesitan alineación en
el backend para completar los flujos definidos por el contrato de SCRUM-190.

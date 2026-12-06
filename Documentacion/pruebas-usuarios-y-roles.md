# Pruebas de Usuarios y roles

## Pruebas automatizadas

Ejecutar desde la raíz del proyecto:

```powershell
npm exec -- vitest run src/services/users.test.ts src/pages/Usuarios/EditUserModal.test.tsx src/pages/Usuarios/UsuariosPage.test.tsx
npm exec -- vitest run src/config/permissionMatrix.test.ts src/components/usuarios/MatrizPermisos.test.tsx src/components/layout/MainLayout.test.tsx src/App.test.tsx
```

La suite comprueba:

1. Contratos HTTP de GET, POST y PUT, incluidos ProblemDetails 400/409/503.
2. Alta, edición, validación, control de versión y reintento.
3. Registro y vinculación de empleados NPD Lead.
4. Cambio del rol propio y aviso al regresar del login.

Los tests de permisos simulan los roles con el mock existente de Keycloak y no
mockean la API.

## Prueba manual con mock

Configura `VITE_USE_MOCK_API=true` antes de iniciar Vite.

1. Ejecuta `npm run dev`.
2. Inicia sesión con un usuario que tenga `operations-administrator`.
3. Abre `/usuarios`.
4. Verifica que aparezca la lista y el contador de usuarios.
5. Pulsa **Crear usuario** y confirma que el drawer ocupe el alto disponible.
6. Envía el formulario vacío y verifica los mensajes de validación.
7. Registra un nombre, correo y rol válidos; confirma el mensaje de éxito.
8. Repite el correo existente y confirma el error de duplicado.
9. Pulsa **Editar** y guarda sin modificar ningún campo; confirma que no
   aparezca un aviso de guardado.
10. Cambia a **NPD Lead** y verifica el formulario del empleado, catálogos y
    validaciones.
11. Cambia el rol de un NPD Lead con colaboradores y revisa el aviso de
    reasignación. No pruebes eliminación: pertenece a SCRUM-232.
12. Abre **Matriz de permisos** y confirma que sea de solo lectura y muestre
    únicamente Operations administrator, Sales / Customer Success y Guest.
13. Inicia sesión como Guest y como Sales / Customer Success; confirma que
    `/usuarios`, `/tablero`, `/auditoria` y `/avisos` muestren **No tienes
    acceso a esta pantalla** y que esos módulos no aparezcan en el menú.

## Prueba manual contra API

1. Configura `VITE_USE_MOCK_API=false` o elimina la variable.
2. Inicia el backend con los endpoints del módulo `access`.
3. Ejecuta el mismo flujo manual.
4. Comprueba que guardar use `PUT /api/v1/access/users/{id}` y que una
   modificación concurrente active `GET /api/v1/access/users/{id}` para
   recargar la versión actual.
5. Verifica las respuestas `400`, `403`, `404`, `409` y `503` en la interfaz.

La autorización real corresponde al backend. El frontend solo oculta o muestra
controles para mejorar la experiencia de usuario.

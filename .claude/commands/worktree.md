---
description: Crea un git worktree aislado en .trees/[nombre] y ejecuta ahí el requerimiento dado
argument-hint: <descripción del requerimiento>
---

Requerimiento del usuario: $ARGUMENTS

Pasos a seguir:

1. A partir del requerimiento, deriva un nombre corto en kebab-case (sin acentos, sin espacios, máx ~40 chars) que lo describa. Ese nombre es `[nombre]`.
2. Verifica que existe la carpeta `.trees/` (créala si no existe) y crea el worktree con una rama nueva:
   `git worktree add .trees/[nombre] -b [nombre]`
3. Cambia el directorio de trabajo (`cd`) a `.trees/[nombre]` para todo el trabajo siguiente. Todo el código y comandos deben ejecutarse ahí, aislado del working tree principal — no toques archivos fuera de `.trees/[nombre]`.
4. Ejecuta el requerimiento completo dentro de ese worktree: analiza, implementa, prueba.
5. Al terminar, informa al usuario (breve) qué se hizo, la ruta del worktree y el nombre de la rama creada. No hagas commit/push ni elimines el worktree salvo que el usuario lo pida.

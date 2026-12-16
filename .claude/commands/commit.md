---
description: Crea un commit siguiendo la especificación Conventional Commits
argument-hint: [pista opcional sobre el tipo, scope o contenido del commit]
allowed-tools: Bash(git status:*), Bash(git diff:*), Bash(git log:*), Bash(git add:*), Bash(git commit:*), Bash(git branch:*), Bash(echo:*)
---

## Contexto

- Rama actual: !`git branch --show-current 2>/dev/null || echo "el repositorio no está inicializado"`
- Estado: !`git status --short 2>/dev/null || echo "el repositorio no está inicializado"`
- Cambios en staging: !`git diff --cached 2>/dev/null || echo "el repositorio no está inicializado"`
- Cambios sin stagear: !`git diff 2>/dev/null || echo "el repositorio no está inicializado"`
- Últimos commits (para seguir el estilo del repo): !`git log --oneline -10 2>/dev/null || echo "el repositorio no está inicializado"`

## Tarea

Crea **un commit** con los cambios actuales siguiendo la especificación [Conventional Commits 1.0.0](https://www.conventionalcommits.org/es/v1.0.0/).

Pista del usuario (puede estar vacía): $ARGUMENTS

### Formato

```
<tipo>[ámbito opcional][!]: <descripción>

[cuerpo opcional]

[pie(s) opcional(es)]
```

### Tipos permitidos

- `feat`: nueva funcionalidad (se corresponde con MINOR en SemVer).
- `fix`: corrección de un bug (se corresponde con PATCH).
- `docs`: cambios solo en documentación.
- `style`: formato que no afecta al significado del código (espacios, comas, etc.).
- `refactor`: cambio de código que no corrige un bug ni añade funcionalidad.
- `perf`: mejora de rendimiento.
- `test`: añadir o corregir tests.
- `build`: cambios en el sistema de build o dependencias (`package.json`, etc.).
- `ci`: cambios en la configuración de integración continua.
- `chore`: tareas de mantenimiento que no tocan `src` ni tests.
- `revert`: revierte un commit anterior.

### Reglas

1. **Descripción**: en español, en imperativo y minúscula inicial, sin punto final, máximo ~72 caracteres en la primera línea.
2. **Ámbito** (opcional): sustantivo entre paréntesis que indique la zona afectada, por ejemplo `feat(vendehumos): ...`, `fix(db): ...`, `docs(claude): ...`. Usa el nombre de la capa o módulo (`controllers`, `services`, `repositories`, `models`, `middlewares`, `routes`, `db`) cuando aplique.
3. **Cuerpo** (opcional): separado por una línea en blanco; explica el *qué* y el *porqué*, no el *cómo*. Añádelo solo si la descripción no basta.
4. **Cambios incompatibles (breaking changes)**: añade `!` tras el tipo/ámbito y/o un pie `BREAKING CHANGE: <descripción>`.
5. **Pies** (opcionales): `Refs: #123`, `Closes: #123`, etc.
6. Si los cambios mezclan varios propósitos distintos, **no** los metas en un solo commit: propón dividirlos y haz commits separados, stageando solo los ficheros de cada uno.
7. Si `$ARGUMENTS` trae una pista, úsala para elegir tipo, ámbito o descripción, pero verifica que concuerda con el diff real.

### Pasos

1. Analiza el diff y decide tipo, ámbito y descripción.
2. Si no hay nada en staging, stagea los ficheros relevantes por nombre (`git add <ficheros>`). **No uses** `git add -A` ni `git add .`, y no incluyas ficheros que puedan contener secretos (`.env`, credenciales) ni la base de datos `vendehumos.db`; avisa si los ves entre los cambios.
3. Si no hay ningún cambio que commitear, díselo al usuario y no hagas nada más.
4. Antes de hacer el commit, muestra el mensaje que has preparado al usuario, y preguntale con la tool `askUserQuestion` si le parece bien. Si te dice que no, entonces preparas otro mensaje y le vuelves a preguntar. Cuando acepte el que le muestras, entonces continua con los siguientes pasos.
5. Crea el commit con `git commit -m` (usa un HEREDOC o varios `-m` si hay cuerpo/pies). Termina el mensaje con la línea de atribución que indique el sistema, si la hay.
6. Ejecuta `git status` y `git log -1` para confirmar el resultado y muestra al usuario el mensaje final del commit.

### Restricciones

- **No hagas `git push`**.
- No uses `--amend`, `--no-verify` ni modifiques la configuración de git.
- No hagas más de lo pedido: solo el/los commit(s).

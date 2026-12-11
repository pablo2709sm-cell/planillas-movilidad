# Planillas de Movilidad V1.0

App web para hacer planillas de gastos de movilidad por trabajador, desde PC, Android o iPhone. No necesita servidor ni instalar programas.

## Qué hace
- Varios usuarios con usuario y clave en cada equipo.
- Perfil obligatorio antes de crear planillas: DNI, apellidos y nombres, empresa, CECO (con la lista de centros de costo) y firma.
- N° de planilla `DNI-0001`, con una secuencia propia por DNI.
- Tope diario de S/ 49.20: solo avisa, no bloquea.
- Descarga de cada planilla en Excel y PDF.
- Respaldo: descargar e importar los datos para pasarlos a otro equipo.

## Dónde se guardan los datos
En el navegador de cada equipo (no hay nube). Descarga un respaldo de vez en cuando desde «Respaldo».

## Uso
- **En línea:** abre el enlace de GitHub Pages. En el celular usa «Agregar a pantalla de inicio» para instalarla.
- **Sin internet en PC:** descarga el repositorio y abre `index.html` con doble clic.

## Mantenimiento
- Empresas, logos y CECOs están en `datos.js`.
- Al publicar cambios, sube `VERSION` en `sw.js` para que los equipos tomen la versión nueva.

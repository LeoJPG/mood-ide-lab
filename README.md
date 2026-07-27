# Mood IDE Lab

Un laboratorio open source para descubrir hasta dónde puede transformarse Visual
Studio Code: primero con APIs soportadas, después con una capa experimental
explícita, reversible y aislada.

La suite incluye siete direcciones visuales: Breakcore, Toybox, Kawaii Ribbon,
Dreamcore, Lavender, 2000s Web y Pocket Console. Cada una combina un tema
soportado con un overhaul de workbench opcional y específico.

## Estado

- Color + TextMate + semantic theme: implementado.
- File icon theme: implementado.
- Product icon theme: implementado.
- Companion extension y dashboard: implementado.
- Editor decorations, hover, CodeLens, inlay hints y terminal: implementado.
- CSS experimental opt-in por colección: implementado, con configuración guiada
  mediante Custom UI Style y reversión documentada.
- Siete colecciones seleccionables: implementadas.
- Cada colección tiene geometría, material, motion, File Icon Theme, Product
  Icon Theme, dashboard y tono de interacción propios.
- Tras el primer setup experimental, el cambio entre colecciones usa sólo
  `Reload Window` para poder compararlas rápidamente.

## Documentación

- [Investigación oficial](docs/RESEARCH.md)
- [Técnicas no oficiales y riesgos](docs/EXPERIMENTAL.md)
- [Arquitectura y colecciones](docs/ARCHITECTURE.md)
- [Inventario del prototipo](docs/PROTOTYPE.md)

## Desarrollo

Abra el repositorio en VS Code y pulse `F5`. El proyecto usa JavaScript
CommonJS sin build step para que el prototipo sea inspeccionable. Ejecute
`npm run check` cuando Node/npm estén disponibles.

## Seguridad

La extensión normal no modifica el IDE. El CSS experimental depende de un
loader de terceros, usa selectores privados y puede dejar la instalación en
estado no soportado. Lea la guía antes de activarlo. No ejecute dos injectors a
la vez.

## Licencia

MIT. Los nombres de productos/personajes mencionados en investigación pertenecen
a sus titulares; no se incluyen assets de terceros.

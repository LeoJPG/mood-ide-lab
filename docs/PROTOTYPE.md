# Prototipo v0.3 — Seven IDE Personalities

## Qué demuestra

### Oficial

- Tema oscuro con más de 200 tokens de workbench, incluyendo chat, notebook,
  diff, Git, debug, testing, terminal, minimap y settings.
- Reglas TextMate, injection grammar para TODO/FIXME/NOTE y semantic-token
  colors coordinados.
- File icon theme SVG pixel-inspired.
- Product icon theme font-based con remappings de chrome común.
- File y Product Icon Themes distintos para cada colección.
- View Container propio en Activity Bar.
- Tree View con siete colecciones y estado.
- Webview View y panel dashboard con CRT local, audio sintetizado tras click y
  reduced motion.
- Status Bar item, commands, menus, keybinding, Quick Pick y Settings UI.
- Decorations con gutter + line + overview ruler para TODO/FIXME/NOTE.
- Hover, CodeLens e Inlay Hints.
- Perfil de pseudoterminal tematizado.

### Experimental

- Wallpaper global abstracto.
- CRT/noise overlay, glass moderado y panel transparency.
- Tabs, headers, menus, inputs, botones y scrollbars con geometría propia.
- Aberración cromática restringida y microanimaciones cortas.
- Reduced-motion kill switch.
- Cambio rápido de colección mediante `Reload Window` después del primer setup,
  sin reinicio completo del proceso de VS Code.

## Qué no intenta

- Mascotas.
- JS inyectado, DOM mutation o partículas.
- Instalación silenciosa de loaders.
- Reescritura de checksums o esconder avisos de integridad.
- Réplicas de marcas/personajes protegidos.

## Uso local

1. Abra este directorio en VS Code.
2. Pulse `F5` para abrir un Extension Development Host.
3. Ejecute `Mood Lab: Choose Collection` y seleccione una de las siete.
4. Abra el icono Mood Lab en Activity Bar.
5. Añada `TODO`, `FIXME` o `NOTE` a un archivo pequeño para ver decorations,
   overview marker, hover e inlay hint.
6. Cree un terminal con el profile `Mood Breakcore Console`.
7. Para la transformación completa, ejecute `Mood Lab: Enable Full Visual
   Overhaul`, lea la advertencia y confirme la configuración de Custom UI Style.

## Criterio de éxito

Sin la capa experimental, el IDE tiene una identidad coherente y fuerte pero
conserva su geometría. Con el CSS experimental deja de parecer simplemente un
recolor: aparecen materialidad, profundidad, textura y motion. Ese salto visual
es real, pero también lo es su coste de compatibilidad.

# Métodos no oficiales y laboratorio experimental

> **Advertencia:** nada de esta sección forma parte del contrato de extensiones.
> Puede romper el IDE, invalidar comprobaciones de integridad, requerir permisos
> de administrador y reabrir una superficie de ejecución de código privilegiado.
> El prototipo oficial no instala, parchea ni oculta nada automáticamente.

## Taxonomía de técnicas

| Técnica | Cómo funciona / qué habilita | Riesgos y compatibilidad | Firma e updates | ¿Publicable normalmente? |
|---|---|---|---|---|
| Loader de CSS | Una extensión/loader parchea el workbench para añadir `<link>`/styles. Permite wallpaper, texturas, bordes, radios, spacing, blur, glow, CRT, fonts por selector y microanimaciones. | Selectores/clases privados cambian. Conflictos entre loaders. CSS puede ocultar controles, romper contraste o consumir GPU con blur/filtros. | Normalmente modifica archivos instalados y dispara “installation is corrupt/unsupported” o altera checksums. Una actualización reemplaza el parche y exige reactivar/reinstalar. En macOS puede afectar la firma del app bundle. | El tema/stylesheet sí puede estar en Marketplace, pero el mecanismo efectivo depende de un injector no oficial y debe declararlo. Algunas extensiones de este tipo han estado en Marketplace; aceptación no equivale a soporte. |
| Inyección de JavaScript | Inserta un script en el renderer del workbench. Puede observar/mutar DOM, responder a eventos, crear partículas, overlays, sonidos globales, animaciones complejas o reinyectar tras cambios. | Riesgo máximo: ejecución en contexto privilegiado del IDE, acceso potencial a contenido sensible, rotura por CSP/Electron/Trusted Types, memory leaks y event storms. Es fácil interferir con keybindings, focus y accesibilidad. | Igual que CSS o peor: parche persistente, integrity mismatch y restauración tras update. El script debe auditarse como código de alta confianza. | No es una capacidad autorizada de una extensión normal. Una extensión que parchee silenciosamente es mala candidata para publicación; separar payload y pedir opt-in explícito. |
| Modificación directa de `workbench.desktop.main.js` / CSS | Busca el bundle instalado y añade código o estilos. Es la base histórica de varios loaders y fondos. | Minificación, hashes y rutas cambian por build/canal/plataforma. Un error puede impedir arrancar. Requiere permisos sobre instalación. | Sí rompe el estado soportado/integridad; updates sobrescriben cambios. Hay que backup/restore y reactivar. | Riesgo alto de rechazo y soporte. Nunca debe ejecutarse en instalación sin confirmación clara. |
| DOM mutation en runtime | JS localiza `.monaco-workbench`, tabs, views, notifications, etc.; añade nodos/atributos/classes o reemplaza elementos. | No hay schema DOM. MutationObserver global puede ser caro; virtualización recicla nodos; selectores de texto/localización son frágiles. Puede capturar datos del editor/chat. | Requiere inyección previa; se pierde al reiniciar si el bootstrap no persiste. | No mediante API oficial. Sólo laboratorio/loader con disclosure. |
| Wallpapers y fondos | CSS `background-image` sobre workbench/editor groups; capas semitransparentes dejan ver la imagen. Doki distingue wallpaper global y background de empty editor. | Legibilidad, contraste, imágenes opacas, rutas locales/CSP y consumo de VRAM. Remote/SSH: el asset debe existir donde renderiza el UI, no en el host remoto. | Si entra por loader: mismatch/reaplicar. Si sólo se muestra dentro de webview: oficial y sin ruptura, pero limitado al panel. | Asset publicable; instalación global no oficial. |
| Stickers / pseudo-elements | `::before`/`::after` fixed con background image/GIF; Doki usa una pseudo-capa del tamaño de la ventana y permite `background-position/size`. | Puede cubrir controles, bloquear clicks si falta `pointer-events:none`, distraer y fallar con layouts/zoom. GIF consume CPU/energía. | Requiere CSS inyectado, así que normalmente reaplicar. | Igual que wallpaper; disclosure obligatorio. |
| Overlays CRT / scanlines / noise | Pseudo-element fixed con repeating gradients/textura y blend mode. Aberración cromática mediante `text-shadow`, `filter: drop-shadow` o capas desplazadas. | Riesgo de moiré, fatiga visual, blur de texto, GPU raster continua y problemas de captura/remote desktop. Nunca aplicar fuerte al código. | Loader/patch; tras update. | Stylesheet publicable; no soporte oficial global. |
| Gradients, glass y textures | CSS gradients, alpha, `backdrop-filter`, border images y box shadows en panels/widgets. | `backdrop-filter` es caro en áreas grandes; transparencias se comportan distinto con GPU/vibrancy. Puede romper high contrast. | Loader/patch; selectores cambian. | No como theme JSON; sí como payload opcional. |
| Partículas / canvas global | JS añade canvas fixed y un loop `requestAnimationFrame`. Permite flores, corazones, chispas, nieve. | Alto coste batería/GPU; leaks al recargar; roba input si no es pointer-transparent; riesgo de epilepsia/motion sickness. Debe pausarse sin foco y respetar reduced motion. | JS injection, integrity y updates. | No como extensión oficial. Mejor reservar a webview oficial o laboratorio claramente opt-in. |
| Microanimaciones de UI | CSS transitions/keyframes para apertura de Quick Pick, menus, tabs, focus y notifications; JS puede detectar eventos. | Transform en elementos virtualizados puede romper hit-testing; `transition: all` es peligrosa; selectores cambian. | CSS/JS injection y reactivación. | Payload sí; ejecución global no oficial. |
| Fuentes no soportadas | CSS aplica `font-family`, weight, variable font axes por componente. Settings oficiales sólo cubren editor/terminal y algunas fuentes generales. | Métricas distintas cortan labels, iconos-font y ligaduras; cargar font remoto es privacidad/CSP. Nunca sobrescribir `.codicon`. | Si se aplica con loader, reaplicar; si usuario instala fuente y cambia setting oficial, no rompe firma. | Font con licencia redistribuible + configuración documentada sí; patch automático no. |
| Reemplazo de assets | Sobrescribir SVG/PNG/font dentro de `resources/app` o interceptar URLs. | Hash/ruta cambia; colisiones con product icon theme; licencias; una sustitución errónea bloquea UI. | Modifica instalación, invalida integridad/firma y se pierde en updates. | No recomendable. Usar File/Product Icon Themes cuando exista ID oficial. |
| Electron flags / vibrancy | Arrancar Electron con flags o módulos que habilitan transparencia, vibrancy, acrylic/blur o desactivan GPU. | Dependiente de OS/Electron; puede reducir seguridad, causar black screens o impedir updates. | Puede no modificar archivos si sólo son flags, pero el bootstrap externo debe mantenerse. | No como Theme API; publicar sólo instrucciones/herramienta separada y reversible. |
| Parches de `product.json` | Cambiar checksum tables, product flags, nombre/branding, proposed API allowlists o defaults. | Puede ocultar la detección sin convertir el build en soportado. Alterar allowlists o seguridad es especialmente frágil. | Sí: instalación modificada; update lo revierte. Posible firma de bundle afectada. | No apropiado para un tema estándar. |
| Proposed API | Compilar contra `vscode.proposed.*.d.ts` y lanzar con `--enable-proposed-api`. Permite probar futuras superficies antes de estabilizarse. | API puede cambiar/eliminarse sin deprecation; sólo versión exacta/Insiders a menudo. No da acceso general al DOM. | No suele romper firma, pero requiere flag/allowlist y build compatible. | Marketplace general no permite depender libremente de proposed API; distribuir como build de laboratorio/VSIX. |
| Fork de Code - OSS | Modificar fuente `vs/workbench`, componentes, CSS, assets, sonidos y layout; compilar una distribución propia. | Coste mayor: mantener fork, merges mensuales, seguridad, telemetry/update service, trademarks, codecs y Marketplace licensing. Es la única vía limpia para control total real del workbench. | No “rompe” su propia firma si se firma/distribuye como producto propio; no se parchea VS Code. Cada upstream release exige rebase/rebuild. | No como extensión. Sí como producto open source separado respetando licencias/marcas y sin asumir acceso al Visual Studio Marketplace. |
| Wrapper externo / overlay OS | Ventana transparente always-on-top alrededor/sobre IDE, hotkeys y sonidos externos. | Focus, multi-monitor, DPI, Wayland/macOS permissions, screen capture y accesibilidad; no conoce layout interno sin automation. | No toca firma ni updates, pero sincronización es frágil. | Aplicación separada, no extensión. Publicable según plataforma, con permisos explícitos. |
| Browser userstyle (vscode.dev) | Extensión del navegador/Stylus aplica CSS a la versión web. | CSP, iframes y cambios DOM; sólo navegador, riesgo de permisos de la extensión. | No firma local; el sitio cambia sin aviso. | Userstyle separado, no VS Code Marketplace. |

## Doki Theme como precedente

Doki Theme confirma empíricamente la frontera: sus color themes son normales,
pero wallpaper y sticker requieren modificar CSS de VS Code. Su documentación
advierte que la instalación queda en estado no soportado, ofrece retirada de
assets, recuerda la configuración y trata de restaurarla después de una
actualización. Los stickers se implementan con una pseudo-capa y acepta imágenes
JPG/PNG/GIF y CSS de posicionamiento. Esto valida la arquitectura de dos capas,
pero también evidencia el coste de mantenimiento.

Fuentes: [Doki Theme Marketplace](https://marketplace.visualstudio.com/items?itemName=unthrottled.doki-theme),
[VSCode Animations](https://marketplace.visualstudio.com/items?itemName=BrandonKirbyson.vscode-animations),
[Custom UI Style](https://marketplace.visualstudio.com/items?itemName=subframe7536.custom-ui-style),
[Apc Customize UI++](https://marketplace.visualstudio.com/items?itemName=drcika.apc-extension),
[VS Code source organization](https://github.com/microsoft/vscode/wiki/source-code-organization).

## Estrategia recomendada

1. **Supported core:** themes, icons y companion extension sin parches.
2. **Experimental payload:** CSS por colección, versionado y auditable; el
   comando sólo copia su URI y abre esta guía.
3. **Injector agnostic:** no acoplar el proyecto a un loader. Documentar
   adaptadores independientes para Custom UI Style / Custom CSS and JS Loader
   cuando se validen contra una build concreta.
4. **JavaScript global mínimo y auditable desde v0.3.2:** el runtime experimental
   sólo observa `pointermove`, calcula una zona fija y alterna la clase
   `mood-sticker-peek` para hacer transparentes los stickers sin bloquear clics.
   No lee texto, editores, archivos ni nodos de contenido. Efectos posteriores
   necesitarán threat model, revisión y kill switch antes de entrar aquí.
5. **Compatibilidad por build:** matriz `producto + versión + canal + OS +
   injector`, screenshot tests y selectores smoke-tested.
6. **Reversibilidad:** backup, desinstalación explícita, no ocultar el warning,
   no reescribir checksums para fingir soporte, no elevar privilegios en silencio.

## Cómo activar el overhaul

1. Seleccione una colección con `Mood Lab: Choose Collection`.
2. Ejecute `Mood Lab: Enable Full Visual Overhaul`.
3. Mood Lab comprobará si está instalado `subframe7536.custom-ui-style`. Si no,
   sólo abrirá su instalador; todavía no parcheará nada.
4. Ejecute el comando de Mood Lab otra vez, lea la advertencia modal y confirme.
5. Mood Lab preserva imports ajenos, añade el CSS de la colección y el pequeño
   runtime compartido de interacción, y ejecuta `Custom UI Style: Reload`. El
   injector gestiona backup y reinicio.

Para retirar sólo Mood Lab, ejecute `Mood Lab: Remove Mood Overhaul
Configuration` y después `Custom UI Style: Reload`. Para devolver VS Code a un
estado completamente sin parche, use `Custom UI Style: Rollback`.

`Mood Lab: Copy Experimental CSS URI` sigue disponible para configuración manual.

Las hojas experimentales incluyen:

- Breakcore: wallpaper abstracto, scanlines y aberración contenida;
- Toybox: paneles plásticos, bordes gruesos y botones que se hunden;
- Kawaii Ribbon: crema/rosa, corazones, flores y superficies suaves;
- Dreamcore: cristales flotantes, blur y entrada atmosférica;
- Lavender: chrome silencioso y mínimo;
- 2000s Web: marcos glossy, bevels y controles de escritorio clásico;
- Pocket Console: carcasas, botones físicos, power LED y speaker texture;
- `prefers-reduced-motion` como kill switch.

No incluye mascotas, partículas ni JS global.

## Presupuesto de rendimiento experimental

- Cero loops continuos en v0.3.
- Máximo un overlay global `pointer-events:none`.
- Blur sólo en superficies grandes con opacidad alta; desactivable en perfil de
  bajo consumo.
- Animaciones sólo de `transform` y `opacity`, duración menor de 180 ms.
- Ninguna animación cuando el sistema solicita reduced motion.
- Wallpapers SVG estáticos y pequeños; evitar GIF/video global.
- Perfil “clean” siempre disponible sin experimental layer.

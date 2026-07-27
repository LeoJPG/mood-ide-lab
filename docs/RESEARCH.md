# Investigación de personalización: Visual Studio Code

Fecha de corte: **14 de julio de 2026**. Esta investigación separa estrictamente
"cambiar el aspecto de una superficie existente" de "añadir contenido propio a
esa superficie". Una extensión oficial no recibe acceso al DOM del workbench;
esa restricción es el límite arquitectónico más importante del proyecto.

El alcance del proyecto se limita deliberadamente a VS Code Desktop. Esto permite
versionar el contrato de extensiones, los tokens y los selectores experimentales
contra un único producto y profundizar en Chat/Copilot sin mantener forks.

## 1. Oficialmente soportado

### Sistema de temas e iconografía

| Superficie | Qué se puede modificar | API / ejemplo | Límites | Rendimiento y estabilidad |
|---|---|---|---|---|
| Color Theme | Color y transparencia de cientos de tokens del workbench: título, Activity Bar, Side Bars, paneles, editor, widgets, terminal, diff, notebook, testing, debug, SCM, chat, etc. | `contributes.themes`; JSON `colors`; usuario: `workbench.colorCustomizations`. Prototipo: `breakcore-afterglow-color-theme.json`. | Sólo propiedades expuestas como tokens. No radios, padding, sombras arbitrarias, imágenes, gradientes ni layout. Algunos tokens sólo aparecen en estados concretos/plataformas. | Declarativo, coste despreciable y API estable. Transparencias excesivas empeoran contraste, no CPU. |
| Syntax Highlighting | Foreground y `bold`, `italic`, `underline`, `strikethrough` por scope léxico. | `tokenColors`, `.tmTheme`, `editor.tokenColorCustomizations`. | No fondo complejo ni cambio de fuente por token. La calidad depende de la gramática del lenguaje. | TextMate corre incrementalmente en el renderer; reglas demasiado amplias/gramáticas regex deficientes pueden afectar escritura. El theming es estable. |
| TextMate scopes | Crear/reemplazar una gramática y añadir injection grammars, incluso marcar `TODO` dentro de comentarios. | `contributes.grammars`, `scopeName`, `injectTo`, `injectionSelector`; inspección con “Developer: Inspect Editor Tokens and Scopes”. | Sólo tokenización basada en regex Oniguruma y contexto de scopes; no conoce tipos ni proyecto. Conflictos entre inyecciones son posibles. | Una gramática mal diseñada puede causar backtracking y latencia. API estable; scopes de gramáticas ajenas pueden cambiar. |
| Semantic Highlighting | Colorear símbolo por significado: clase, función, readonly, deprecated, async, lenguaje, etc. Definir tipos/modificadores nuevos. | Tema: `semanticHighlighting` + `semanticTokenColors`. Proveedor: `registerDocumentSemanticTokensProvider` / range provider; `semanticTokenTypes`, `semanticTokenModifiers`, `semanticTokenScopes`. | Depende del language server/proveedor; aparece después del TextMate inicial. No todas las lenguas emiten los mismos tokens. Sin transparencia. | Usar deltas/rangos en documentos grandes. Contrato estable; el vocabulario de un proveedor externo puede variar. |
| File Icon Themes | SVG/PNG o glyph de fuente para archivo, carpeta abierta/cerrada, root, nombres, extensiones, language IDs y variantes light/high contrast. | `contributes.iconThemes`; `iconDefinitions`, `fileExtensions`, `fileNames`, `folderNames`, `languageIds`. | Sin glob general; sólo un segmento de padre opcional. No animación. El matching tiene precedencia fija. | Declarativo y estable. Miles de asociaciones aumentan memoria/lookup ligeramente; preferir SVG pequeños o font. |
| Product Icon Themes | Redefinir los iconos identificados del producto: Activity Bar, acciones, árbol, folding, debug, status, etc. | `contributes.productIconThemes`; `fonts` + `iconDefinitions`. | Es font-based, no SVG individual por icono; sólo iconos que tengan ID tematizable. No color multicanal por glyph ni animación. | Muy barato y estable. Los nuevos IDs requieren actualizar la colección; un ID privado puede desaparecer. |
| Iconos propios de extensión | Codicons/`ThemeIcon`, colores de tema, SVG claro/oscuro para comandos, TreeItems, StatusBar, tests, SCM, chat participant, etc. | `ThemeIcon`, `$(sparkle)`, `iconPath`, `contributes.icons` y `contributes.colors`. | No sustituye iconos internos sin product theme. SVG de contribuciones se sanitiza y no debe contener scripts. | Estable; usar Codicons evita carga de assets. |

Fuentes: [Theming](https://code.visualstudio.com/api/extension-capabilities/theming),
[Color Theme](https://code.visualstudio.com/api/extension-guides/color-theme),
[Theme Color Reference](https://code.visualstudio.com/api/references/theme-color),
[Syntax Highlighting](https://code.visualstudio.com/api/language-extensions/syntax-highlight-guide),
[Semantic Highlighting](https://code.visualstudio.com/api/language-extensions/semantic-highlight-guide),
[File Icon Theme](https://code.visualstudio.com/api/extension-guides/file-icon-theme),
[Product Icons](https://code.visualstudio.com/api/references/icons-in-labels).

### Workbench nativo existente

En estas superficies un tema puede cambiar los tokens existentes; una extensión
no puede reestructurarlas ni añadir HTML arbitrario.

| Superficie | Qué permite | API / ejemplos | Límites | Rendimiento / estabilidad |
|---|---|---|---|---|
| Title Bar y Command Center | Fondos, foreground, borde; comandos pueden aparecer según los menús admitidos. | `titleBar.*`, `commandCenter.*`, `window.activeBorder`; `contributes.menus`. | Sin textura, altura, tipografía o posición. `window.activeBorder` tiene restricciones de plataforma/title bar. | Declarativo, estable; comprobar Windows/macOS/Linux. |
| Activity Bar | Colores, badge, borde/indicador; añadir un View Container con icono. | `activityBar.*`, `viewsContainers.activitybar`. | No controlar tamaño, espaciado o DOM; no reordenar contenedores del usuario. | Estable. Un exceso de contenedores degrada UX, no el renderer. |
| Primary/Secondary Side Bar | Fondo, headers, sticky scroll, listas y bordes; Tree/Webview/Welcome Views propios. | `sideBar.*`, `sideBarSectionHeader.*`, `views`, `viewsContainers`. | No reemplazar Explorer/Search ni cambiar su layout interno; el usuario puede mover Views. | Colores baratos; Webview View tiene coste de renderer y memoria. |
| Panel / Auxiliary Bar | Colores, títulos, bordes; vistas propias movibles a estos contenedores. | `panel.*`, `panelTitle.*`, `viewsContainers.panel`, `views`. | No skin geométrico, no interceptar paneles ajenos. | Estable. Mantener pocas vistas activas. |
| Status Bar | Colores por estado; texto, codicons, tooltip, accesibilidad, comando, prioridad de items propios. | `statusBar.*`; `window.createStatusBarItem`. | No altura, fuente, fondos con imagen ni controlar items ajenos. | Muy estable; actualizar texto sólo cuando cambia el estado. |
| Editor Groups y Tabs | Fondos, foreground, bordes, estados active/dirty/hover, grupo vacío, drop target. | `editorGroup.*`, `editorGroupHeader.*`, `tab.*`. | No forma/radio, margen, animación, iconos por tab ni plantilla. Tab API sirve para observar/cerrar, no dibujar. | Tematización barata y estable. IDs nuevos varían por versión. |
| Editor | Fondo, cursor, selección, línea, whitespace, indent guides, bracket pairs, widgets, suggest, hover, peek, sticky scroll. | `editor.*`, `editorWidget.*`, `editorSuggestWidget.*`, `peekView.*`. | No wallpaper oficial ni CSS; el background es color plano. No dibujar fuera de Decoration API. | Estable; alpha correcto evita ocultar texto. |
| Minimap | Fondo/opacidad, slider y marcadores de selección/find/error/warning/chat/Git. | `minimap.*`, `minimapSlider.*`, `minimapGutter.*`. | No textura, forma o renderer propio. Decoraciones pueden poner marcadores, no píxeles arbitrarios. | Barato; demasiadas decoraciones/markers sí pueden saturar. |
| Scrollbars | Track/sombra y estados del slider. | `scrollbar.*`, `scrollbarSlider.*`, variantes notebook. | Sin ancho, radio, autohide o animación desde tema. | Estable y barato. |
| Breadcrumbs | Fondo, foreground, foco, selección, picker; contenido viene de document symbols. | `breadcrumb.*`; `DocumentSymbolProvider` alimenta símbolos. | No plantilla visual ni separadores personalizados. | Provider debe cancelar y cachear; theming estable. |
| Terminal | Paleta ANSI, background/foreground, cursor, selección, find, tabs, overview ruler; crear terminal shell o pseudoterminal. | `terminal.*`; `window.createTerminal`, `Pseudoterminal`, `registerTerminalProfileProvider`, `contributes.terminal`. | No CSS del xterm, wallpaper o fuente exclusiva desde una extensión. Fuente/family son settings del usuario. Un pseudoterminal no debe fingir ser shell real. | La paleta es barata; PTY debe gestionar backpressure/eventos. API estable. |
| Problems / Output / Debug Console | Colores de severidad, links, salida; crear OutputChannel/LogOutputChannel. | `problems*`, `outputView.*`, `debugConsole.*`, `window.createOutputChannel`. | No layout/HTML en canales de texto. | Evitar logs por carácter; API estable. |
| Notifications | Colores del tema; mostrar info/warning/error con botones y progreso. | `notifications.*`; `showInformationMessage`, `showWarningMessage`, `showErrorMessage`, `withProgress`. | Una extensión no controla plantilla, posición, tipografía, tiempo exacto ni notificaciones ajenas. | Muy estable; spam daña UX y activa trabajo innecesario. |
| Quick Pick / Input | Colores de Quick Input; items con label, detail, description, iconos, separators, buttons, multi-select. | `quickInput.*`; `showQuickPick`, `createQuickPick`, `showInputBox`. | No HTML/CSS, miniaturas arbitrarias o layout libre. | Estable; filtrar/paginar listas enormes y cancelar tareas. |
| Settings UI | Colores de Settings, grupos/controles generados desde JSON Schema, enums, markdown y scopes. | `settings.*`; `contributes.configuration`, `configurationDefaults`. | No panel settings HTML ni CSS; orden/layout final pertenece a VS Code. No cambiar settings sin consentimiento/contexto. | Declarativo y estable. Schemas gigantes ralentizan IntelliSense. |
| Menús y Context Menus | Añadir comandos/submenús con grupos, `when`, `enablement`, icono/alt command en ubicaciones publicadas. | `contributes.commands`, `contributes.menus`, `contributes.submenus`, context keys. | Sólo locations enumeradas; no estilizar ni eliminar acciones ajenas. | Estable; `when` declarativo es barato. |
| Welcome / Walkthroughs | Welcome content Markdown en una Tree View vacía; onboarding multipaso con imágenes, SVG, Markdown, botones y estados. | `viewsWelcome`, `contributes.walkthroughs`, `setContext`. | Welcome sólo en views vacías; no reemplaza toda la Welcome Page del producto. | Estable; assets livianos. |

La referencia canónica de tokens es [Theme Color](https://code.visualstudio.com/api/references/theme-color)
y la de ubicaciones es [Contribution Points](https://code.visualstudio.com/api/references/contribution-points).

### Superficies añadibles o enriquecibles por extensión

| Superficie | Qué se puede construir | API / ejemplo | Límites | Rendimiento / estabilidad |
|---|---|---|---|---|
| Tree Views | Árbol jerárquico, iconos, descriptions, Markdown tooltips, badges, checkbox, drag/drop, multi-select, commands y acciones inline. | `TreeDataProvider`, `createTreeView`, `TreeItem`, `views`. | Render nativo y estilos del tema; no celdas HTML ni altura arbitraria. | Estable. Resolver hijos de forma lazy; no refrescar todo el árbol continuamente. |
| Custom Views | Tree View, Welcome View o Webview View en contenedores existentes/propios. | `views`, `viewsContainers`, `registerWebviewViewProvider`. | El usuario controla posición; UX oficial recomienda limitar webviews. | Estable; Webview es un renderer aislado adicional. |
| Webviews | HTML/CSS/JS completos, Canvas/SVG, imágenes, audio, animación, formularios y mensajería con extension host. | `createWebviewPanel`, `registerWebviewViewProvider`, `asWebviewUri`, `postMessage`. | Sólo dentro de su rectángulo; no accede al DOM del IDE. CSP, sanitización, workspace trust y accesibilidad son responsabilidad propia. | API estable. Coste alto relativo: cada webview usa memoria/renderer; pausar timers ocultos y evitar `retainContextWhenHidden` salvo necesidad. |
| Custom Editors | Editor read-only/editable totalmente visual para extensiones de archivo, undo/redo/save/backup y múltiples vistas. | `registerCustomEditorProvider`, `CustomTextEditorProvider`, `contributes.customEditors`. | No sustituye el editor de texto universal sin asociación/elección; la vista sigue siendo webview aislada. | Estable pero compleja; sincronizar documento y webviews eficientemente. |
| Editor Decorations | Fondo/borde/outline/color/opacity/text decoration, `before`/`after`, gutter icon, overview ruler, range/whole line, light/dark variants. | `createTextEditorDecorationType`, `TextEditor.setDecorations`, `DecorationOptions`. | Sólo dentro del editor. `before/after` no deben alterar semántica; no eventos de click directos ni HTML. Fuente/radio están limitados a propiedades aceptadas. | Estable. Reutilizar tipos, decorar sólo visible, agrupar `setDecorations`, limitar documentos grandes. Prototipo aplica tope de líneas. |
| Inline Decorations | Texto/estilo antes o después de rangos, letter spacing limitado, cursor/opacity y contenido Unicode. | `DecorationRenderOptions.before/after`, `contentText`, `ThemableDecorationAttachmentRenderOptions`. | No widgets interactivos; copiar/seleccionar puede ser confuso; accesibilidad limitada. | Igual que decorations; evitar miles. |
| Gutter Decorations | Icono en glyph margin, estados light/dark, hover general mediante decoration. | `gutterIconPath`, `gutterIconSize`. | Un slot estrecho; no click API específico. Puede competir con breakpoints/tests/SCM. | Barato en cantidades moderadas; usar SVG local. |
| Overview Ruler | Marcadores de color por rango y lane izquierda/centro/derecha/full. | `overviewRulerColor`, `OverviewRulerLane`. | No forma, tooltip ni interacción propia. | Muy barato hasta volúmenes altos. |
| Hovers | Markdown, links seguros, code blocks, iconos, range. | `languages.registerHoverProvider`, `Hover`, `MarkdownString`. | Render nativo, sin CSS/JS; `isTrusted` debe minimizarse. Providers compiten/se combinan. | Estable; cancelar y no hacer I/O lento en hover. |
| CodeLens | Líneas de comandos/estado encima del código, resolubles de forma lazy. | `registerCodeLensProvider`, `CodeLens`. | Apariencia nativa y una línea; demasiados desplazan visualmente el documento. | Estable; resolver lazy y emitir cambios con moderación. |
| Inlay Hints | Etiquetas inline de tipo/parámetro con partes, tooltips, command, padding, text edits. | `registerInlayHintsProvider`, `InlayHint`, `InlayHintLabelPart`. | Estilo global del tema; no CSS por hint ni imágenes. El usuario puede desactivarlos. | Estable; limitar al range solicitado y cancelar análisis. |
| Diagnostics y inline errors | Squiggles, severidad, related info y Problems; colores tematizables. | `createDiagnosticCollection`, `Diagnostic`; `editorError.*`, `problems*`. | No usar errores como adorno: tienen semántica y afectan accesibilidad/testing. | Estable; actualizar por documento, no recrear globalmente. |
| Folding / Symbols / Breadcrumbs | Proveer rangos, Outline, Go to Symbol y datos de breadcrumb. | `registerFoldingRangeProvider`, `registerDocumentSymbolProvider`. | Render y estilo nativos. | Estable; cache/cancel en archivos grandes. |
| Notebook UI | Tematizar cells/toolbars/outputs/scrollbar; crear serializer, controller/kernel, status bar items, code cell execution y renderer HTML para MIME propio. | `workspace.registerNotebookSerializer`, `notebooks.createNotebookController`, `registerNotebookCellStatusBarItemProvider`, `contributes.notebookRenderer`. | No CSS global del notebook desde la extensión; renderer sólo controla su output MIME sandboxed. | API estable. Renderers y outputs ricos pueden ser pesados; virtualizar y liberar recursos. |
| Diff / Multi Diff | Colores insert/delete/unchanged, borders, overview; abrir diff y proveer documentos virtuales o multi-diff source. | `diffEditor.*`, comando `vscode.diff`, `TextDocumentContentProvider`; APIs adicionales según versión. | No algoritmo/DOM del diff mediante tema; APIs multi-diff recientes requieren matriz de versión. | Tematización estable; documentos enormes afectan Monaco. |
| Testing UI | Árbol de tests, perfiles run/debug/coverage, results, output, inline messages y decorations, iconos/colores tematizables. | `tests.createTestController`, `TestItem`, `TestRunProfile`, `TestRun`. | Render nativo; no skin/layout libre. No crear tests ficticios como decoración. | Estable desde 1.59; discovery incremental y lazy. |
| Git / SCM UI | Colores y decorations del Git integrado; o proveedor SCM propio con groups, resource states, badges, input box, commands. | `gitDecoration.*`; `scm.createSourceControl`, `SourceControlResourceGroup`, `SourceControlResourceState`. | La API pública no permite remaquetar Git ni interceptar todo el built-in. API Git interna de la extensión incorporada no es contrato general. | SCM pública estable; filesystem scans deben ser incrementales. |
| Debug UI | Temas de toolbar/icons/console/breakpoints; contribute debugger, configs, variables y controlar sesiones/breakpoints. | `debug.*`, `debugIcon.*`, `contributes.debuggers`, `DebugAdapterDescriptorFactory`, `vscode.debug`. | El Debug Adapter Protocol aporta datos, no HTML. Layout/skins siguen siendo nativos. | API/DAP estables; adapter separado tiene coste y debe procesar mensajes eficientemente. |
| Chat UI | Colores de chat/inline chat; chat participants con icono, slash commands, followups y respuestas streaming con Markdown, imágenes, botones, progress, references y file trees; tools para agentes. | `chat.*`, `inlineChat.*`; `contributes.chatParticipants`, `chat.createChatParticipant`, `contributes.languageModelTools`, `lm.registerTool`. | No se controla el layout/CSS del Chat. Acceso a modelos depende de disponibilidad y consentimiento. | APIs oficiales actuales, pero evolucionan más rápido que core UI: fijar engine y hacer feature detection. Streaming y tools deben cancelar pronto. |
| Comments UI | Threads, comments, Markdown bodies, reactions, states, icons y menús. | `comments.createCommentController`, `CommentThread`, menu locations `comments/*`. | Render nativo; pensado para revisión, no decoración general. | Estable; paginar/cargar bajo demanda. |
| Terminal links/completion/shell integration | Detectar links, ofrecer profiles y completions, observar shell integration/comandos según API disponible. | `registerTerminalLinkProvider`, `registerTerminalProfileProvider`, terminal completion contributions/API. | No modificar el buffer arbitrariamente ni estilos xterm globales. Algunas APIs son nuevas o dependen del shell. | Proveedores deben ser rápidos y tolerar que una API reciente no exista en versiones antiguas. |
| Tasks | Definir tareas, ejecutar procesos y mostrar progreso/terminal integrado. | `tasks.registerTaskProvider`, `Task`, `ShellExecution`, `CustomExecution`. | UI de Tasks nativa; no tematización propia más allá de tokens generales. | Estable; evitar enumeración costosa en `provideTasks`. |
| Authentication / Accounts | Proveedor de sesión, iconos/commands relacionados y status. | `authentication.registerAuthenticationProvider`, `getSession`. | No skin del menú Accounts; requisitos fuertes de seguridad y secretos. | Estable; no usar sólo por estética. |

Fuentes: [Extending the Workbench](https://code.visualstudio.com/api/extension-capabilities/extending-workbench),
[Tree View API](https://code.visualstudio.com/api/extension-guides/tree-view),
[Webview API](https://code.visualstudio.com/api/extension-guides/webview),
[Custom Editors](https://code.visualstudio.com/api/extension-guides/custom-editors),
[Notebook API](https://code.visualstudio.com/api/extension-guides/notebook),
[Testing API](https://code.visualstudio.com/api/extension-guides/testing),
[SCM API](https://code.visualstudio.com/api/extension-guides/scm-provider),
[Debugger Extensions](https://code.visualstudio.com/api/extension-guides/debugger-extension),
[Chat Participant API](https://code.visualstudio.com/api/extension-guides/ai/chat),
[Language Model Tool API](https://code.visualstudio.com/api/extension-guides/ai/tools),
[VS Code API reference](https://code.visualstudio.com/api/references/vscode-api),
[official extension samples](https://github.com/microsoft/vscode-extension-samples).

### Qué no puede hacer la API oficial

- Acceder o observar el DOM/CSS del workbench.
- Cambiar radios, padding, tamaños, fuentes por componente, sombras, filtros,
  `backdrop-filter`, gradientes o imágenes de superficies nativas.
- Poner un wallpaper detrás de editores nativos o un overlay global.
- Añadir partículas o animar tabs/menús/notificaciones nativas.
- Reemplazar assets arbitrarios sin un contribution point (color/file/product
  theme, icon path, webview, renderer, etc.).
- Cambiar la geometría del minimap, scrollbar, Activity Bar o Status Bar.
- Reproducir sonidos globales de interacción del IDE. Audio sí es posible dentro
  de una webview tras interacción del usuario, o mediante proceso externo con
  implicaciones de plataforma/consentimiento que no son una API visual.
- Hacer que un webview desborde su panel y cubra UI nativa.

La documentación oficial lo dice expresamente: las extensiones no acceden al
DOM del UI de VS Code. [Extension Capabilities](https://code.visualstudio.com/api/extension-capabilities/overview).

## Veredicto oficial

Con APIs soportadas sí podemos lograr una identidad coherente y profunda:
paleta completa, sintaxis, tres capas de iconografía, detalles inline, paneles
propios, onboarding y sonido/motion dentro de webviews. Pero las superficies
nativas conservarán la geometría de VS Code. El resultado puede ser claramente
"Mood", aunque seguirá siendo reconocible como VS Code. Para cruzar esa frontera
visual hace falta la capa no oficial documentada por separado.

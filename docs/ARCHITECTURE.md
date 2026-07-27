# Arquitectura del proyecto

## Principios

- **Una colección es datos + assets + intención**, no código copiado.
- **La capa soportada nunca depende de la experimental.** Si se elimina todo
  `packages/experimental`, el VSIX sigue funcionando.
- **Assets de colección no se comparten accidentalmente.** Lo común vive en
  `packages/assets`; lo identitario vive junto a su `collection.json`.
- **Un manifiesto por colección** permite generar temas, validar licencias,
  construir previews y activar subconjuntos coherentes.
- **Progressive enhancement:** color theme solo → tres themes coordinados →
  companion UI → experimental CSS. Cada escalón funciona por separado.

## Mapa

```text
mood/
├─ assets/                         # branding y SVG genérico del VSIX
├─ collections/
│  ├─ README.md
│  └─ breakcore/
│     ├─ collection.json           # contrato canónico
│     └─ assets/                   # wallpaper, textura, overlays, sonido...
├─ packages/
│  ├─ assets/                      # primitives/licensed shared assets
│  ├─ themes/                      # color + TextMate + semantic JSON
│  ├─ icon-themes/                 # asociaciones de archivos/carpetas
│  ├─ product-icons/               # font + mappings de UI
│  ├─ companion-extension/         # runtime oficial
│  ├─ experimental/                # payload opt-in, nunca auto-instalado
│  └─ shared/                      # catálogo, tokens y utilidades puras
├─ schemas/                        # contrato de collection.json
├─ scripts/                        # validación/build reproducible
└─ docs/                           # investigación, riesgos y decisiones
```

## Contrato de una colección

Cada `collection.json` declara:

- `id`, label, estado y referencias visuales;
- palette semántica, no nombres de componentes (`surfaceRaised`, no
  `sidebarPurple`);
- assets relativos y con licencia documentada;
- capabilities oficiales y experimentales;
- intensidad de motion y política reduced-motion;
- densidad visual.

Una colección completa podrá añadir en el futuro:

```text
collections/<id>/
├─ collection.json
├─ tokens.json
├─ assets/
│  ├─ icons/
│  ├─ sounds/
│  ├─ textures/
│  ├─ wallpapers/
│  └─ overlays/
├─ themes/
│  ├─ dark.json
│  ├─ light.json
│  └─ high-contrast.json
├─ experimental/
│  ├─ vscode.css
│  └─ vscode.css
└─ tests/
   ├─ fixtures/
   └─ baselines/
```

## Capas de ejecución

| Capa | Contenido | Confianza | Distribución |
|---|---|---|---|
| Declarativa | Color/File/Product themes, schemas, commands/menus | Alta | Marketplace / Open VSX / VSIX |
| Companion | API estable, decorations, views, webviews, terminal | Alta | Mismo VSIX o extensión companion separable |
| Experimental CSS | Wallpaper, geometry, glass, CRT, motion | Baja/opt-in | Payload en repo + injector del usuario |
| Experimental JS | DOM, audio global, partículas | Muy baja | No v0.3; build lab separada y auditada |
| Fork | Control total de Code - OSS | Producto distinto | Distribución propia |

## Decisión de empaquetado v0.3

El prototipo usa un único VSIX para reducir fricción, pero mantiene fronteras de
directorios y dependencias. Antes de publicar una suite grande conviene dividir:

1. `mood-themes` — declarativo, sin activation code;
2. `mood-companion` — runtime oficial y onboarding;
3. `mood-lab` — tooling experimental, fuera del camino normal.

La división futura no cambia manifests de colección ni rutas lógicas.

## Matriz de colecciones

| Colección | Núcleo visual | Riesgo de saturación | Reglas de uso |
|---|---|---|---|
| 💿 Breakcore | pastel ácido, pixel, CRT, glitch | Alto | aberración sólo en chrome, scanline < 6%, cero loop continuo |
| 🧸 Toybox | plástico glossy, piezas, botones físicos | Medio | 1 sombra dura por control, formas grandes sólo en panel propio |
| 🌸 Kawaii | rosa/crema, lazos, corazones, flores | Alto | adornos en bordes/empty state, nunca detrás de texto; evitar marcas registradas en nombre/assets distribuidos |
| 💤 Dreamcore | nubes, blur, gradientes, flotación | Medio | preservar contraste 4.5:1; blur desactivable |
| 🪻 Lavender | lavanda minimal, productividad | Bajo | base “safe mode”; cero motion no funcional |
| 📺 2000s Web | XP/MSN/Aero, marcos y widgets | Alto | skeuomorphism en webviews; chrome nativo con versión contenida |
| 🎮 Nintendo DS | consola, pixel, botones y clicks | Medio | no usar logos/trade dress protegidos; inspiración genérica portátil |

## IP y naming

“Sanrio”, “My Melody”, “Kuromi”, “Cinnamoroll”, “Nintendo”, “Windows XP” y
“MSN” son referencias de investigación, no una licencia para redistribuir arte,
logos, audio o trade dress. Las colecciones públicas deben usar nombres y assets
originales (por ejemplo `Kawaii Ribbon` y `Pocket Console`) salvo permiso
expreso. Todo asset debe llevar origen/licencia en un futuro `ASSETS.yml`.

## Testing requerido para crecer

- Validación JSON/schema y existencia de assets.
- Smoke test de activación sin workspace y en untrusted workspace.
- Screenshot baselines: VS Code Stable/Insiders, Windows/macOS/Linux.
- Fixtures para JS/TS, Python, Rust, Markdown, JSON, diff, notebook, tests, Git,
  debug, terminal y chat.
- Perfil de extension host y GPU con/without experimental CSS.
- WCAG contrast, high contrast, zoom 80–200%, reduced motion y keyboard-only.
- Matriz explícita de selectors experimentales por build; fallo cerrado (sin
  inyección) si la build no está validada.

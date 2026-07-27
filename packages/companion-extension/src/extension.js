'use strict';

const vscode = require('vscode');
const fs = require('fs');
const path = require('path');
const { COLLECTIONS } = require('../../shared/collections');

let decorationsEnabled = true;
let markerDecoration;
let lineDecoration;
let status;

async function activate(context) {
  const config = vscode.workspace.getConfiguration('moodLab');
  decorationsEnabled = config.get('decorations.enabled', true);

  markerDecoration = vscode.window.createTextEditorDecorationType({
    gutterIconPath: vscode.Uri.file(context.asAbsolutePath('assets/icons/gutter-glitch.svg')),
    gutterIconSize: 'contain',
    overviewRulerColor: new vscode.ThemeColor('moodLab.glitch'),
    overviewRulerLane: vscode.OverviewRulerLane.Right,
    isWholeLine: false
  });
  lineDecoration = vscode.window.createTextEditorDecorationType({
    backgroundColor: new vscode.ThemeColor('editor.wordHighlightBackground'),
    borderColor: new vscode.ThemeColor('moodLab.accent'),
    borderStyle: 'solid',
    borderWidth: '0 0 0 1px',
    isWholeLine: true
  });
  context.subscriptions.push(markerDecoration, lineDecoration);

  status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 90);
  const activeCollection = currentCollection();
  status.text = `$(${activeCollection.icon}) ${activeCollection.label.replace(/^\S+\s/, '').toUpperCase()}`;
  status.tooltip = 'Mood IDE Lab — open the visual dashboard';
  status.command = 'moodLab.openDashboard';
  status.name = 'Mood IDE Lab collection';
  status.show();
  context.subscriptions.push(status);
  await repairOverhaulImport(context, activeCollection);

  const tree = new CollectionTreeProvider();
  context.subscriptions.push(vscode.window.registerTreeDataProvider('moodLab.collections', tree));
  context.subscriptions.push(vscode.window.registerWebviewViewProvider('moodLab.dashboard', new DashboardViewProvider(context.extensionUri)));

  registerCommands(context, tree);
  registerEditorExperiments(context);
  registerTerminal(context);

  context.subscriptions.push(vscode.window.onDidChangeActiveTextEditor(updateDecorations));
  context.subscriptions.push(vscode.window.onDidChangeTextEditorVisibleRanges(event => updateDecorations(event.textEditor)));
  context.subscriptions.push(vscode.workspace.onDidChangeTextDocument(event => {
    const editor = vscode.window.activeTextEditor;
    if (editor && event.document === editor.document) updateDecorations(editor);
  }));
  context.subscriptions.push(vscode.workspace.onDidChangeConfiguration(event => {
    if (event.affectsConfiguration('moodLab.decorations.enabled')) {
      decorationsEnabled = vscode.workspace.getConfiguration('moodLab').get('decorations.enabled', true);
      updateDecorations(vscode.window.activeTextEditor);
    }
  }));

  updateDecorations(vscode.window.activeTextEditor);
}

function registerCommands(context, tree) {
  async function activateCollection(id) {
    const collection = COLLECTIONS.find(item => item.id === id) || COLLECTIONS[0];
    const target = vscode.ConfigurationTarget.Global;
    await vscode.workspace.getConfiguration('workbench').update('colorTheme', collection.theme, target);
    await vscode.workspace.getConfiguration('workbench').update('iconTheme', collection.iconTheme, target);
    await vscode.workspace.getConfiguration('workbench').update('productIconTheme', collection.productTheme, target);
    await vscode.workspace.getConfiguration('moodLab').update('collection', collection.id, target);
    status.text = `$(${collection.icon}) ${collection.label.replace(/^\S+\s/, '').toUpperCase()}`;
    const custom = vscode.workspace.getConfiguration('custom-ui-style');
    const imports = custom.get('external.imports', []);
    const overhaulConfigured = Array.isArray(imports) && imports.some(isMoodImport);
    if (overhaulConfigured) {
      const preserved = imports.filter(item => !isMoodImport(item));
      preserved.push(...visualImports(context, collection));
      await custom.update('external.imports', preserved, target);
      const fastApplied = await writeLinkedExperimentalFiles(context, collection);
      const apply = await vscode.window.showInformationMessage(`${collection.label} selected with its own colors, file icons, product icons, geometry, material, and motion.`, fastApplied ? 'Apply with window reload' : 'Apply with injector');
      if (apply) await vscode.commands.executeCommand(fastApplied ? 'workbench.action.reloadWindow' : 'custom-ui-style.reload');
    } else {
      vscode.window.showInformationMessage(`${collection.label} activated. Run “Mood Lab: Enable Full Visual Overhaul” for geometry, material, texture, and motion.`);
    }
    tree.refresh();
  }

  context.subscriptions.push(vscode.commands.registerCommand('moodLab.activateBreakcore', () => activateCollection('breakcore')));
  context.subscriptions.push(vscode.commands.registerCommand('moodLab.activateCollection', activateCollection));

  context.subscriptions.push(vscode.commands.registerCommand('moodLab.openDashboard', () => openDashboardPanel(context.extensionUri)));
  context.subscriptions.push(vscode.commands.registerCommand('moodLab.toggleDecorations', async () => {
    decorationsEnabled = !decorationsEnabled;
    await vscode.workspace.getConfiguration('moodLab').update('decorations.enabled', decorationsEnabled, vscode.ConfigurationTarget.Global);
    updateDecorations(vscode.window.activeTextEditor);
    vscode.window.setStatusBarMessage(`Mood Lab decorations ${decorationsEnabled ? 'enabled' : 'disabled'}`, 2500);
  }));
  context.subscriptions.push(vscode.commands.registerCommand('moodLab.showCollectionPicker', async () => {
    const picked = await vscode.window.showQuickPick(COLLECTIONS.map(collection => ({
      label: collection.label,
      description: collection.status,
      detail: collection.detail,
      collection
    })), { title: 'Mood IDE collections', placeHolder: 'Choose an aesthetic system' });
    if (!picked) return;
    return activateCollection(picked.collection.id);
  }));
  context.subscriptions.push(vscode.commands.registerCommand('moodLab.copyExperimentalCssUri', async () => {
    const collection = currentCollection();
    const cssUri = visualCssUri(context, collection);
    await vscode.env.clipboard.writeText(cssUri);
    const choice = await vscode.window.showWarningMessage(`${collection.label} overhaul CSS URI copied. Injection modifies VS Code outside the supported Extension API.`, 'Open safety guide');
    if (choice) vscode.commands.executeCommand('moodLab.openExperimentalGuide');
  }));
  context.subscriptions.push(vscode.commands.registerCommand('moodLab.enableVisualOverhaul', async () => {
    const injectorId = 'subframe7536.custom-ui-style';
    const injector = vscode.extensions.getExtension(injectorId);
    if (!injector) {
      const install = await vscode.window.showWarningMessage(
        'The full overhaul needs Custom UI Style, which patches VS Code files and creates backups. It is unsupported by VS Code.',
        { modal: true, detail: 'Nothing will be patched until you run this command again and approve the final configuration.' },
        'Open installer'
      );
      if (install) await vscode.commands.executeCommand('workbench.extensions.installExtension', injectorId);
      return;
    }
    const collection = currentCollection();
    const approve = await vscode.window.showWarningMessage(
      `Enable the full ${collection.label} workbench overhaul?`,
      { modal: true, detail: 'This configures Custom UI Style to patch VS Code. It can trigger an unsupported-installation state and must be reapplied after VS Code updates. The injector creates backups and provides Rollback.' },
      'Configure and apply'
    );
    if (!approve) return;
    const custom = vscode.workspace.getConfiguration('custom-ui-style');
    const existing = custom.get('external.imports', []);
    const preserved = Array.isArray(existing) ? existing.filter(item => !isMoodImport(item)) : [];
    preserved.push(...visualImports(context, collection));
    await custom.update('external.imports', preserved, vscode.ConfigurationTarget.Global);
    await custom.update('external.loadStrategy', 'refetch', vscode.ConfigurationTarget.Global);
    const fastApplied = await writeLinkedExperimentalFiles(context, collection);
    await vscode.commands.executeCommand(fastApplied ? 'workbench.action.reloadWindow' : 'custom-ui-style.reload');
  }));
  context.subscriptions.push(vscode.commands.registerCommand('moodLab.disableVisualOverhaul', async () => {
    const custom = vscode.workspace.getConfiguration('custom-ui-style');
    const existing = custom.get('external.imports', []);
    const preserved = Array.isArray(existing) ? existing.filter(item => !isMoodImport(item)) : [];
    await custom.update('external.imports', preserved, vscode.ConfigurationTarget.Global);
    vscode.window.showInformationMessage('Mood CSS removed from Custom UI Style. Run “Custom UI Style: Reload” to apply; use its Rollback command to restore an unpatched VS Code installation.');
  }));
  context.subscriptions.push(vscode.commands.registerCommand('moodLab.openExperimentalGuide', () => {
    const uri = vscode.Uri.file(context.asAbsolutePath('docs/EXPERIMENTAL.md'));
    return vscode.commands.executeCommand('markdown.showPreview', uri);
  }));
}

function registerEditorExperiments(context) {
  const selector = [{ scheme: 'file' }, { scheme: 'untitled' }];
  context.subscriptions.push(vscode.languages.registerHoverProvider(selector, {
    provideHover(document, position) {
      const range = document.getWordRangeAtPosition(position, /TODO|FIXME|NOTE/);
      if (!range) return;
      const word = document.getText(range);
      const md = new vscode.MarkdownString(`### $(sparkle) ${word}\nMood Lab marks intentional work-in-progress without changing document content.`);
      md.isTrusted = false;
      return new vscode.Hover(md, range);
    }
  }));

  context.subscriptions.push(vscode.languages.registerCodeLensProvider(selector, {
    provideCodeLenses(document) {
      if (!decorationsEnabled || document.lineCount === 0) return [];
      return [new vscode.CodeLens(new vscode.Range(0, 0, 0, 0), {
        title: '$(sparkle) Mood: open visual controls',
        command: 'moodLab.openDashboard'
      })];
    }
  }));

  context.subscriptions.push(vscode.languages.registerInlayHintsProvider(selector, {
    provideInlayHints(document, range) {
      if (!decorationsEnabled) return [];
      const hints = [];
      const end = Math.min(range.end.line, range.start.line + 300);
      for (let line = range.start.line; line <= end; line++) {
        const text = document.lineAt(line).text;
        if (/\b(TODO|FIXME)\b/.test(text)) {
          const hint = new vscode.InlayHint(new vscode.Position(line, text.length), '  ♡ queued', vscode.InlayHintKind.Type);
          hint.tooltip = 'Decorative Mood Lab inlay hint';
          hint.paddingLeft = true;
          hints.push(hint);
        }
      }
      return hints;
    }
  }));
}

function updateDecorations(editor) {
  if (!editor || !markerDecoration || !lineDecoration) return;
  if (!decorationsEnabled) {
    editor.setDecorations(markerDecoration, []);
    editor.setDecorations(lineDecoration, []);
    return;
  }
  const max = vscode.workspace.getConfiguration('moodLab').get('decorations.maxVisibleLines', 1500);
  if (editor.document.lineCount > max) {
    editor.setDecorations(markerDecoration, []);
    editor.setDecorations(lineDecoration, []);
    return;
  }
  const ranges = [];
  for (const visible of editor.visibleRanges) {
    for (let line = visible.start.line; line <= visible.end.line; line++) {
      if (/\b(TODO|FIXME|NOTE)\b/.test(editor.document.lineAt(line).text)) {
        ranges.push(editor.document.lineAt(line).range);
      }
    }
  }
  editor.setDecorations(markerDecoration, ranges);
  editor.setDecorations(lineDecoration, ranges);
}

function registerTerminal(context) {
  context.subscriptions.push(vscode.window.registerTerminalProfileProvider('moodLab.breakcoreTerminal', {
    provideTerminalProfile() {
      const writeEmitter = new vscode.EventEmitter();
      const closeEmitter = new vscode.EventEmitter();
      const pty = {
        onDidWrite: writeEmitter.event,
        onDidClose: closeEmitter.event,
        open() {
          writeEmitter.fire('\x1b[38;2;255;113;206m╭─ MOOD BREAKCORE CONSOLE ─────────────╮\r\n');
          writeEmitter.fire('\x1b[38;2;1;205;254m│ official pseudoterminal surface       │\r\n');
          writeEmitter.fire('\x1b[38;2;184;247;57m╰─ type help or clear · Ctrl+C exits ──╯\x1b[0m\r\n\r\n♡ ');
        },
        close() {},
        handleInput(data) {
          if (data === '\r') writeEmitter.fire('\r\nThis console is decorative; use a real shell for commands.\r\n♡ ');
          else if (data === '\x03') closeEmitter.fire();
          else if (data === '\x7f') writeEmitter.fire('\b \b');
          else writeEmitter.fire(data);
        }
      };
      return new vscode.TerminalProfile({ name: 'Mood Breakcore Console', pty, iconPath: new vscode.ThemeIcon('sparkle') });
    }
  }));
}

class CollectionTreeProvider {
  constructor() { this.emitter = new vscode.EventEmitter(); this.onDidChangeTreeData = this.emitter.event; }
  refresh() { this.emitter.fire(); }
  getChildren() { return COLLECTIONS; }
  getTreeItem(collection) {
    const item = new vscode.TreeItem(collection.label, vscode.TreeItemCollapsibleState.None);
    item.description = collection.status;
    item.tooltip = new vscode.MarkdownString(`**${collection.label}**\n\n${collection.detail}`);
    item.iconPath = new vscode.ThemeIcon(collection.icon, collection.id === 'breakcore' ? new vscode.ThemeColor('moodLab.accent') : undefined);
    item.contextValue = `moodCollection.${collection.status.toLowerCase()}`;
    item.command = { command: 'moodLab.activateCollection', title: `Activate ${collection.label}`, arguments: [collection.id] };
    return item;
  }
}

function currentCollection() {
  const id = vscode.workspace.getConfiguration('moodLab').get('collection', 'breakcore');
  return COLLECTIONS.find(item => item.id === id) || COLLECTIONS[0];
}

function visualCssUri(context, collection) {
  return vscode.Uri.file(context.asAbsolutePath(`packages/experimental/styles/${collection.css}`)).toString(true);
}

function visualRuntimeUri(context) {
  return vscode.Uri.file(context.asAbsolutePath('packages/experimental/runtime/sticker-hover.js')).toString(true);
}

function visualImports(context, collection) {
  return [visualCssUri(context, collection), visualRuntimeUri(context)];
}

function isMoodImport(item) {
  const value = typeof item === 'string' ? item : item && item.url;
  return typeof value === 'string' && /mood-ide-lab|packages\/experimental\/styles/i.test(value.replace(/\\/g, '/'));
}

async function repairOverhaulImport(context, collection) {
  const custom = vscode.workspace.getConfiguration('custom-ui-style');
  const imports = custom.get('external.imports', []);
  if (!Array.isArray(imports) || !imports.some(isMoodImport)) return;
  const expected = visualImports(context, collection);
  const values = imports.map(item => (typeof item === 'string' ? item : item && item.url));
  if (expected.every(uri => values.includes(uri))) return;
  const preserved = imports.filter(item => !isMoodImport(item));
  preserved.push(...expected);
  await custom.update('external.imports', preserved, vscode.ConfigurationTarget.Global);
}

async function writeLinkedExperimentalFiles(context, collection) {
  const cssSource = context.asAbsolutePath(`packages/experimental/styles/${collection.css}`);
  const runtimeSource = context.asAbsolutePath('packages/experimental/runtime/sticker-hover.js');
  const candidates = [
    path.join(vscode.env.appRoot, 'out', 'vs', 'code', 'electron-browser', 'workbench'),
    path.join(vscode.env.appRoot, 'out', 'vs', 'code', 'electron-sandbox', 'workbench')
  ];
  for (const directory of candidates) {
    const html = path.join(directory, 'workbench.html');
    const cssTarget = path.join(directory, 'external.css');
    const runtimeTarget = path.join(directory, 'external.js');
    try {
      if (!fs.existsSync(html) || !fs.existsSync(cssTarget) || !fs.existsSync(runtimeTarget)) continue;
      const markup = await fs.promises.readFile(html, 'utf8');
      if (!markup.includes('external.css') || !markup.includes('external.js')) continue;
      await Promise.all([
        fs.promises.copyFile(cssSource, cssTarget),
        fs.promises.copyFile(runtimeSource, runtimeTarget)
      ]);
      return true;
    } catch (error) {
      console.warn(`Mood Lab fast CSS switch failed for ${directory}`, error);
    }
  }
  return false;
}

class DashboardViewProvider {
  constructor(extensionUri) { this.extensionUri = extensionUri; }
  resolveWebviewView(view) {
    const collection = currentCollection();
    view.webview.options = { enableScripts: true, localResourceRoots: [this.extensionUri] };
    view.webview.html = dashboardHtml(view.webview, true, collection);
    view.webview.onDidReceiveMessage(message => {
      if (message.command === 'activate') vscode.commands.executeCommand('moodLab.activateCollection', collection.id);
      if (message.command === 'experimental') vscode.commands.executeCommand('moodLab.openExperimentalGuide');
      if (message.command === 'overhaul') vscode.commands.executeCommand('moodLab.enableVisualOverhaul');
    });
  }
}

function openDashboardPanel(extensionUri) {
  const collection = currentCollection();
  const panel = vscode.window.createWebviewPanel('moodLab.dashboardPanel', `Mood Lab — ${collection.label}`, vscode.ViewColumn.Beside, {
    enableScripts: true,
    retainContextWhenHidden: false,
    localResourceRoots: [extensionUri]
  });
  panel.webview.html = dashboardHtml(panel.webview, false, collection);
  panel.webview.onDidReceiveMessage(message => {
    if (message.command === 'activate') vscode.commands.executeCommand('moodLab.activateCollection', collection.id);
    if (message.command === 'experimental') vscode.commands.executeCommand('moodLab.openExperimentalGuide');
    if (message.command === 'overhaul') vscode.commands.executeCommand('moodLab.enableVisualOverhaul');
  });
}

function dashboardHtml(webview, compact, collection) {
  const nonce = getNonce();
  const reduced = vscode.workspace.getConfiguration('moodLab').get('motion.reduced', false);
  const palettes = {
    breakcore: ['#ff71ce', '#01cdfe', '#b8f739', '#171126'], toybox: ['#f04f78', '#57d6ff', '#f5b82e', '#172a46'],
    kawaii: ['#e789af', '#a8d8c6', '#fff8f3', '#573e50'], dreamcore: ['#d5b8f5', '#9dceff', '#bce5d0', '#18253d'],
    lavender: ['#a98cc7', '#a9c6df', '#a9cbaF', '#1e1b26'], '2000s-web': ['#2d78c8', '#f3a51b', '#dceeff', '#1d3152'],
    'nintendo-ds': ['#9ce7d4', '#f08e9d', '#f3d76b', '#20242b']
  };
  const [pink, cyan, lime, ink] = palettes[collection.id] || palettes.breakcore;
  const title = collection.label.replace(/^\S+\s/, '').toUpperCase();
  const titleHtml = title.split(' ').map((word, index) => index ? `<br><span>${word}</span>` : word).join('');
  return `<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}';">
  <style nonce="${nonce}">
  :root{color-scheme:dark;--pink:${pink};--cyan:${cyan};--lime:${lime};--violet:${pink};--ink:${ink};--card:color-mix(in srgb,${ink} 88%,white)}
  *{box-sizing:border-box}body{margin:0;color:var(--vscode-foreground);background:radial-gradient(circle at 90% 0,#ff71ce22,transparent 35%),linear-gradient(135deg,#171126,#10152a);font-family:var(--vscode-font-family);min-height:100vh;overflow-x:hidden}
  body:after{content:"";position:fixed;inset:0;pointer-events:none;background:repeating-linear-gradient(0deg,#fff0 0 3px,#fff08 4px);opacity:.16;mix-blend-mode:overlay}
  main{max-width:${compact ? '560px' : '980px'};margin:auto;padding:${compact ? '16px' : 'clamp(24px,6vw,72px)'}}
  .eyebrow{color:var(--cyan);letter-spacing:.18em;text-transform:uppercase;font-size:11px}.hero{font-size:clamp(30px,7vw,76px);line-height:.9;margin:.3em 0;text-shadow:2px 0 #01cdfe66,-2px 0 #ff71ce66}.hero span{color:var(--pink)}
  .lead{max-width:58ch;color:#cdbadd;line-height:1.65}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin:28px 0}.card{position:relative;padding:18px;border:1px solid #b967ff55;background:var(--card);box-shadow:7px 7px 0 #01cdfe12;border-radius:10px;overflow:hidden}.card:before{content:"";position:absolute;left:0;top:0;width:34%;height:2px;background:var(--pink)}.metric{font-size:24px;color:var(--lime);font-weight:700}.label{font-size:12px;color:#a993bb;margin-top:7px}
  button{font:inherit;font-weight:700;border:0;border-radius:7px;padding:11px 15px;margin:4px 6px 4px 0;cursor:pointer;background:var(--pink);color:var(--ink);box-shadow:3px 3px 0 var(--cyan)}button.secondary{background:#2b1e46;color:#f8edff;border:1px solid var(--violet);box-shadow:none}button:focus-visible{outline:2px solid var(--lime);outline-offset:3px}
  .signal{display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--lime);box-shadow:0 0 12px var(--lime);margin-right:7px}${reduced ? '' : '.signal{animation:pulse 1.7s ease-in-out infinite}@keyframes pulse{50%{opacity:.35;transform:scale(.75)}}'}
  body.toybox{background:radial-gradient(circle at 12% 85%,#59e39155 0 70px,transparent 72px),linear-gradient(135deg,#172a46,#294f80)}body.toybox .card{border:3px solid #0e1c30;border-radius:18px;box-shadow:inset 0 4px #fff2,6px 7px 0 #0e1c30}body.toybox button{border:2px solid #0e1c30;border-radius:14px;box-shadow:inset 0 3px #fff6,0 4px 0 #0e1c30}
  body.kawaii{color-scheme:light;color:#573e50;background:radial-gradient(circle at 15px 15px,#e789af22 2px,transparent 3px) 0 0/30px 30px,linear-gradient(135deg,#fff7f8,#fff1e8)}body.kawaii .card{background:#fff8f3e8;border:1px solid #e8b7ca;border-radius:18px;box-shadow:0 10px 30px #a75f7b20}body.kawaii button{border-radius:999px;box-shadow:0 5px 14px #a75f7b30}body.kawaii .hero{text-shadow:none}
  body.dreamcore{background:radial-gradient(ellipse at 18% 12%,#fff3,transparent 25%),linear-gradient(155deg,#506b92,#18253d 60%,#29294b)}body.dreamcore .card{background:#18253d99;border:1px solid #d8e8ff40;border-radius:22px;backdrop-filter:blur(18px);box-shadow:0 18px 60px #07101f55}body.dreamcore button{border-radius:999px;box-shadow:0 10px 30px #07101f55}
  body.lavender{background:#1e1b26}body.lavender .card{background:#24202d;border:1px solid #a98cc722;border-radius:7px;box-shadow:none}body.lavender .hero{text-shadow:none;letter-spacing:-.04em}body.lavender button{border-radius:6px;box-shadow:none}
  body[class="2000s-web"]{color-scheme:light;color:#1d3152;background:linear-gradient(135deg,#8fc6ff,#d9efff 48%,#81b6ec);font-family:Tahoma,"Segoe UI",sans-serif}body[class="2000s-web"] .card{background:linear-gradient(#fff,#dceeff);border:2px outset #f5fbff;border-radius:4px;box-shadow:3px 4px 9px #234c7444}body[class="2000s-web"] button{border:2px outset #d9ecff;border-radius:4px;background:linear-gradient(#62a7e9,#246bb6);color:#fff;box-shadow:none}
  body.nintendo-ds{background:linear-gradient(#252a31,#171a1f)}body.nintendo-ds .card{background:#20242b;border:4px solid #111419;border-radius:16px;box-shadow:inset 0 0 0 1px #59616c,0 6px 0 #0b0d10}body.nintendo-ds button{border:2px solid #111419;border-radius:999px;box-shadow:inset -2px -3px #3f458d,0 3px 0 #0b0d10}
  @media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
  </style></head><body class="${collection.id}"><main><div class="eyebrow"><i class="signal"></i>${collection.status} collection</div><h1 class="hero">${titleHtml}</h1><p class="lead">${collection.detail}. The supported layer coordinates color, syntax, icons and companion UI; the full overhaul adds collection-specific geometry, material, texture and motion.</p><div class="grid"><div class="card"><div class="metric">7</div><div class="label">functional collections</div></div><div class="card"><div class="metric">3</div><div class="label">coordinated theme layers</div></div><div class="card"><div class="metric">FULL</div><div class="label">optional workbench overhaul</div></div></div><button id="activate">Activate collection</button><button id="overhaul">Enable full overhaul</button><button class="secondary" id="experimental">Read the risk boundary</button></main>
  <script nonce="${nonce}">const vscode=acquireVsCodeApi();function click(){try{const A=window.AudioContext||window.webkitAudioContext,a=new A(),o=a.createOscillator(),g=a.createGain();o.frequency.setValueAtTime(${collection.tone[0]},a.currentTime);o.frequency.exponentialRampToValueAtTime(${collection.tone[1]},a.currentTime+.06);g.gain.setValueAtTime(.035,a.currentTime);g.gain.exponentialRampToValueAtTime(.001,a.currentTime+.09);o.connect(g).connect(a.destination);o.start();o.stop(a.currentTime+.1)}catch{}}document.querySelector('#activate').onclick=()=>{click();vscode.postMessage({command:'activate'})};document.querySelector('#overhaul').onclick=()=>{click();vscode.postMessage({command:'overhaul'})};document.querySelector('#experimental').onclick=()=>{click();vscode.postMessage({command:'experimental'})};</script></body></html>`;
}

function getNonce() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let value = '';
  for (let i = 0; i < 24; i++) value += chars.charAt(Math.floor(Math.random() * chars.length));
  return value;
}

function deactivate() {}

module.exports = { activate, deactivate };

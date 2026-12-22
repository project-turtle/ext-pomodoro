# Pomodoro Timer

A focus timer for the [Turtle Shell](https://github.com/project-turtle/turtle-shell) top
bar and quick settings. It is an example extension. Its code shows the Turtle Shell
extension API, and this README walks through writing an extension of your own.

To try it, open Settings → Extensions, click **+**, choose **GitHub Repository…** and
enter `project-turtle/ext-pomodoro`. You can also run
`turtle-ext install github:project-turtle/ext-pomodoro`.

Version 1.2 and later need a Turtle Shell with extension API 1.1. An older Turtle Shell
keeps version 1.1.2.

## Write a Turtle Shell extension

You need a Turtle session. Its terminal has the `turtle-ext` command, which talks to the
running shell. The steps below build a small extension and then point to the parts of
Pomodoro that do the same thing at full size.

### 1. Make a folder with a manifest

An extension is a folder with a `manifest.json` and a JavaScript module. Start with this
manifest:

```json
{
  "id": "org.example.hello",
  "name": "Hello",
  "version": "1.0.0",
  "apiVersion": "1.1",
  "description": "Says hello from quick settings.",
  "author": "Your Name",
  "license": "GPL-2.0-or-later",
  "repository": "your-name/turtle-hello",
  "entry": "extension.js",
  "icon": "icons/hello-symbolic.svg",
  "categories": ["utilities"]
}
```

| Field | Rules |
|---|---|
| `id` | Required. Lowercase letters, digits, dots and dashes, up to 80 characters. Pick a name you own, like `org.yourname.hello`. Never change it, because Turtle Shell uses it to match updates. |
| `version` | Required. Numbers like `1.2.3`, optionally followed by a tag like `-beta.1`. |
| `apiVersion` | Required. The version of the extension API it needs, like `"1.1"`. See below. |
| `entry` | The module to load. `extension.js` if you leave it out. |
| `icon` | A path inside the folder. A `-symbolic.svg` icon follows the theme's colors. |
| `repository` | `owner/repo` on GitHub. |
| `categories` | One or more of `connectivity`, `sound-display`, `system`, `utilities`, `fun` and `other`, the best fit first. The extension site lists the extension under them, and Turtle Shell shows your controls under the first one when people arrange their top bar and quick settings. See below for which to pick. |

Which category:

| Category | For |
|---|---|
| `connectivity` | Networks, VPNs, Bluetooth, and the devices you connect: phones, drives, printers. |
| `sound-display` | Volume, microphone, music and video playback, brightness, night light, themes and wallpapers, screen rotation. |
| `system` | The computer itself: battery and power, keyboard, touchpad and mouse, accessibility, updates, system monitors, settings, locking and shutting down. |
| `utilities` | Tools and live info: timers, clipboard, screenshots, keeping awake, Do Not Disturb, weather. |
| `fun` | Just for fun: games, pets, jokes. |
| `other` | Anything else, like tweaks to the shell itself. |

Which API version: the first number goes up when the API changes in a way that breaks
old extensions, the second when it gains something new. An extension runs when the first
number is the same as Turtle Shell's and the second is the same or lower. So a `"1.0"`
extension runs on a Turtle Shell with 1.1, but a `"1.1"` extension doesn't run on one with
1.0. Turtle Shell lists an extension it can't run but doesn't load it. Use the lowest
version that has everything you use: 1.1 added the shared meters (`ctx.meters`,
`menu.addMeter()`). An old `1` means `"1.0"`.

When more than one category seems to fit:

- Only shows readings: where what it measures is (CPU and temperatures: `system`; network speed: `connectivity`).
- Something you connect, and its battery: `connectivity`. The computer's own parts: `system`.
- An online service (cloud sync, mail, chat): `utilities`. `connectivity` is for the connection itself.
- Looks (themes, wallpapers, window effects): `sound-display`. `fun` is for things with no practical use.
- About the shell itself (workspaces, tray icons): `other`.

### 2. Write the entry module

The entry module exports a class with `enable(ctx)` and `disable()`. Turtle Shell calls
`enable` when the extension starts and `disable` when it stops or reloads. `enable` may
be `async`.

```js
// extension.js
export default class HelloExtension {
    enable(ctx) {
        this._control = ctx.registerControl({
            id: 'hello',
            name: 'Hello',
            icon: 'icons/hello-symbolic.svg',
            toggleable: true,
            activate: () => {
                this._control.active = !this._control.active;
                ctx.notify('Hello', this._control.active ? 'On' : 'Off');
            },
        });
    }

    disable() {
        this._control = null;
    }
}
```

`ctx` is the extension's context. Everything you create through it goes away by itself
when the extension stops: controls, timers, stylesheets and store listeners. That is
why Pomodoro's `disable()` only saves its state and clears its fields.

When a callback throws, Turtle Shell writes the error to the extension's log and keeps
running. Read the log with `turtle-ext logs <id>`, or in Settings → Extensions → View Logs.

### 3. Load it from the folder

From the extension's folder in a Turtle session:

```sh
turtle-ext link .                       # load it from this folder
turtle-ext watch org.example.hello      # reload it whenever a file changes
turtle-ext logs org.example.hello --follow
```

Turtle Shell asks you to confirm before it loads a folder. Each reload copies the folder,
leaving out `.git`, `node_modules` and `_work`, and imports every module again. Changes
to any file show up. You can also right-click the control and choose
**Reload Extension**.

The first time, the new control appears in quick settings and a notification says so. Use
**Edit Layout…** in quick settings to move it to the top bar.

### 4. Add a control

`ctx.registerControl()` adds a control. It is the same kind of control as the stock
ones, so it can sit in quick settings, in the top bar, or both. It returns a handle.

These are the options Pomodoro uses (`extension.js`):

```js
this._control = ctx.registerControl({
    id: 'timer',                        // unique in this extension
    name: 'Pomodoro',
    icon: 'icons/sand-watch-symbolic.svg',
    toggleable: true,                   // a click calls activate()
    hasMenu: true,                      // it has a menu (buildMenu)
    hasShortText: true,                 // it can show text in the top bar ("24:15")
    hasStatusIcon: true,
    defaultCompactClick: 'toggle',      // in the top bar, a click toggles
    placement: 'qs',                    // first placement: 'qs', 'panel', 'both' or 'none'
    // category: 'utilities',           // its own category, if not the manifest's first
    activate: () => this._timer.toggle(),
    buildMenu: menu => this._buildMenu(menu),
    createIndicatorActor: () => this._createRing(),
    getContextSettings: () => this._contextSettings(),
});
```

Set fields on the handle to update the control. Pomodoro does this in `_sync()`:

```js
control.active = timer.running;
control.shortText = timer.label;
control.title = 'Focus';
control.subtitle = '24:15 · Paused';
```

The handle also has `sensitive`, `visible`, `icon`, `sliderValue` and `sliderMax`, and
three methods: `rebuildMenu()`, `notifyContextSettingsChanged()` and `destroy()`.

For a slider control, set `hasSlider: true` and handle `onSliderChanged(value)`.
`onScroll(dx, dy)` handles the scroll wheel over the control.

### 5. Build a menu

`buildMenu(menu)` runs when the menu opens. Pomodoro's menu (`_buildMenu`) uses most of
the builder:

| Call | Adds |
|---|---|
| `menu.addItem(label, onClick, {icon, subtitle, keepOpen})` | A button. It returns an item with `setLabel()` and `setIcon()`. |
| `menu.addToggle(label, value, onChange)` | A switch. The menu stays open when it flips. |
| `menu.addRadioGroup(options, active, onChange)` | A set of choices like `[{value: 25, label: '25 Minutes'}]`. |
| `menu.addSeparator(label)` | A line, with an optional heading. |
| `menu.addSubMenu(label, populate, {icon})` | A section that expands. `populate` gets its own builder. |
| `menu.addMeter(spec)` | A meter row: an icon, a title and a value, a thin bar, and a line under it. Pomodoro's "Focus · 15:30 left" row. It returns an item with `update()`. See [step 8](#8-show-a-meter). |
| `menu.addWidget(actor)` | Any St actor. |
| `menu.setFooterAction(label, onClick)` | A button at the bottom. |

Call `handle.rebuildMenu()` when the menu's content changes. Pomodoro does this when the
focus length changes.

### 6. Add right-click settings

`getContextSettings()` returns the settings shown when someone right-clicks the control.
Each entry has a `type`: `toggle`, `radio`, `button` or `separator`.

```js
_contextSettings() {
    return [
        {
            type: 'toggle',
            label: 'Notify When a Phase Ends',
            value: this._ctx.store.get('notify', true),
            onChange: on => this._ctx.store.set('notify', on),
        },
        {
            type: 'radio',
            label: 'Focus Length',
            value: 25,
            options: [{value: 15, label: '15 Minutes'}, {value: 25, label: '25 Minutes'}],
            onChange: m => this._setFocus(m),
        },
    ];
}
```

A `button` entry takes `onClick` instead of `onChange`. Call
`handle.notifyContextSettingsChanged()` when a value changes some other way.

### 7. Save settings

`ctx.store` holds any value JSON can hold. It needs no schema, and it survives reloads,
restarts and updates. Turtle Shell writes it to
`~/.config/turtle-shell/extensions/<id>.json`.

```js
const durations = ctx.store.get('durations', {});   // the second argument is the default
ctx.store.set('durations', durations);
ctx.store.delete('state');
const stop = ctx.store.onChanged('notify', (key, value) => {});
```

Pomodoro saves the timer's state on every tick, so a reload carries on where it left off.

### 8. Show a meter

`createIndicatorActor()` returns an actor to show in the top bar instead of the icon.
`ctx.meters.create(spec)` makes one of Turtle Shell's shared meters, so readings look
the same across extensions. Pomodoro shows a ring that fills up as the phase goes by
(`_createRing`):

```js
createIndicatorActor: () => ctx.meters.create({
    style: 'ring',
    model: () => ({
        value: timer.progress,          // how full, from 0 to 1
        color: 'orange',                // green on a break, gray while paused
        dot: onBreak ? 'green' : null,  // a dot in the middle
    }),
}),
```

| Style | Looks like | For |
|---|---|---|
| `bar` | A label's letters stacked ("C P U") or an icon, then a capsule that fills up. `extra: [{value}]` adds slim bars after it. | Usage and levels |
| `gauge` | An arc with a needle, the label or icon under it. | One value at a glance |
| `value` | The label or icon over a value ("CPU" over "42%"). `template: '100%'` is its widest text, so its width stays put. | Numbers |
| `lines` | Lines of text after a prefix ("↑66Kb" over "↓754Kb"). | Two short readings |
| `ring` | A circle that fills clockwise from the top. Small, like an icon, with nothing or a `dot` inside. Large with an `icon`, a short `label` (up to 3 characters), or more rings (`extra: [{value}]`) inside. | Timers and limits |

Every style takes:

- `value`: how full, from 0 to 1.
- `color`: `blue` (the default), `teal`, `green`, `yellow`, `orange`, `red`, `purple`,
  `pink` or `gray`, or `#rrggbb`.
- `levels`: where the fill turns yellow and then red: `'usage'`, `'memory'`, `'load'`, or
  your own `{warning: 0.7, critical: 0.9}`. These win over `color`.
- `colors: false`: fills in the theme's text color instead.
- `label`, or `icon` (an icon name or a path in the folder) with `iconColor`.
- `dot`: a color, or `true` for the text color.
- `model`: a function that returns any of these. The meter reads it again on every
  `update()`.

Call `meter.update(patch)` to change part of the spec, or `meter.update()` to read the
model again. Pomodoro calls `update()` on every tick.

The rest of `ctx.meters`:

| Call | What it does |
|---|---|
| `ctx.meters.createRow(meters, {tight})` | Puts several meters side by side, evenly spaced (or close together with `tight: true`). Return it from `createIndicatorActor()`. |
| `ctx.meters.createGraph({values, levels})` | A row of mini bars, like per-core CPU usage. Add it to a menu with `menu.addWidget()`. |
| `ctx.meters.styleOptions(['bar', 'gauge', 'value'], {off: true})` | Choices for a style menu, for `menu.addRadioGroup()` or a `radio` setting. |
| `ctx.meters.colors`, `ctx.meters.levels` | The palette and the level presets. |

A menu row (`menu.addMeter(spec)`) takes `title`, `icon`, `iconColor`, `value`, `text`
(the percentage if you leave it out), `subtitle`, `color`, `levels` and `model`.

You can still draw your own indicator: return an `St.DrawingArea` and draw it with Cairo
in the theme's foreground color. The shell adds the top bar's shadow from what you draw,
so don't draw one yourself. Define classes with plain `GObject.registerClass()`. Turtle
Shell gives each class a type name unique to the extension and the reload, so reloading
never clashes with the old class.

### 9. Use the rest of the context

| Call | What it does |
|---|---|
| `ctx.addInterval(ms, callback)` | Calls `callback` every `ms` until it returns `false`. Pomodoro's 1-second tick uses it. |
| `ctx.addTimeout(ms, callback)` | Calls `callback` once. |
| `ctx.removeTimeout(id)` | Stops one of the above early. |
| `ctx.notify(title, body)` | Shows a notification. |
| `ctx.log()`, `ctx.warn()`, `ctx.error()` | Write to the extension's log. |
| `ctx.loadStylesheet('stylesheet.css')` | Adds CSS to the shell theme. |
| `ctx.icon(nameOrPath)` | Turns an icon name or a path in the folder into an icon. |
| `ctx.getGSettings(schemaId)` | Opens GSettings from a schema compiled in the folder's `schemas/`. |
| `ctx.dir`, `ctx.dataDir` | The folder the extension runs from, and a folder for its own data. |
| `ctx.metadata`, `ctx.id` | The manifest and the id. |
| `ctx.meters` | The shared meters. See [step 8](#8-show-a-meter). |
| `ctx.apiVersion`, `ctx.hasApi('1.2')` | Turtle Shell's extension API version (`"1.1"`), and whether it has a given version. Use it before something a newer API added. |
| `ctx.openSettings(panel)` | Opens a Settings page. |
| `ctx.spawnPrefs(argv)` | Runs a program from the extension's folder, like a preferences window. |

You can split the code into several modules. Pomodoro keeps the timer logic in
`timer.js` and imports it with `import {PomodoroTimer} from './timer.js'`. Reloads read
every module again.

### 10. Publish it on GitHub

Turtle Shell installs extensions from GitHub releases. A release needs a `.turtle-ext`
file, which is a renamed ZIP of the folder.

1. Copy `.github/workflows/release.yml`, `scripts/package.sh` and `.gitattributes` from
   this repository into yours. The workflow needs no changes.
2. Push the repository to GitHub as a public repository.
3. Set `"version"` in `manifest.json`, commit, then tag the commit with the same
   version and push the tag:

   ```sh
   git tag v1.0.0
   git push origin main v1.0.0
   ```

The workflow checks that the tag matches the manifest's version, builds
`<id>-<version>.turtle-ext` and publishes it as a release. GitHub publishes a SHA-256
checksum for the file, and Turtle Shell checks it when it downloads. People can then
install with `turtle-ext install github:your-name/turtle-hello` or from Settings →
Extensions. Installed copies check for a new release once a day.

When you raise `apiVersion`, people whose Turtle Shell is older keep the release they
have. A new install gets the newest release their Turtle Shell can run, and the
extension site shows which one that is.

`.gitattributes` lists the files to leave out of the package, like `.github`. Add your
own lines, for example `docs export-ignore` for screenshots. Run `scripts/package.sh` to
build the package on your computer, then test it with `turtle-ext install
org.example.hello-1.0.0.turtle-ext`.

## Release this extension

This repository releases the same way. Change `"version"` in `manifest.json`, commit,
and push a matching tag like `v1.2.0`.

Pomodoro Timer is licensed under GPL-2.0-or-later. See `LICENSE`.

// Pomodoro Timer: an example Turtle Extension.
//
// Shows how to:
//  - register a Control (ctx.registerControl): a toggle with a menu, text
//    in the top bar ("24:15") and a status icon;
//  - show a shared meter (ctx.meters, API 1.1) in the top bar
//    (createIndicatorActor): a ring that fills up as the phase goes by;
//  - build its menu (buildMenu), with a meter row (menu.addMeter), and
//    right-click settings (getContextSettings);
//  - keep settings and state in ctx.store (survives reloads and restarts);
//  - run a timer with ctx.addInterval (removed by itself on disable);
//  - split code over several modules (timer.js) that all reload together.
//
// Try it: turtle-ext link . in this folder, then right-click the control →
// Reload Extension after editing (or turn on Auto Reload).

import {PHASE_NAMES, Phase, PomodoroTimer} from './timer.js';

const FOCUS_CHOICES = [15, 25, 50];
const DEFAULT_DURATIONS = {
    [Phase.FOCUS]: 25,
    [Phase.SHORT_BREAK]: 5,
    [Phase.LONG_BREAK]: 15,
};

// Palette names from ctx.meters.colors: orange while focusing, green on a
// break, gray while paused.
const FOCUS_COLOR = 'orange';
const BREAK_COLOR = 'green';
const PAUSED_COLOR = 'gray';

export default class PomodoroExtension {
    enable(ctx) {
        this._ctx = ctx;
        this._rings = new Set();
        const durations = {...DEFAULT_DURATIONS, ...ctx.store.get('durations', {})};
        this._timer = new PomodoroTimer(durations,
            () => this._sync(),
            (ended, next) => this._phaseEnded(ended, next));
        this._timer.restore(ctx.store.get('state'));

        this._control = ctx.registerControl({
            id: 'timer',
            name: 'Pomodoro',
            icon: 'icons/sand-watch-symbolic.svg',
            toggleable: true,
            hasMenu: true,
            hasShortText: true,
            hasStatusIcon: true,
            // A click starts / pauses; the middle button opens the menu.
            defaultCompactClick: 'toggle',
            placement: 'qs',
            activate: () => this._timer.toggle(),
            buildMenu: menu => this._buildMenu(menu),
            createIndicatorActor: () => this._createRing(),
            getContextSettings: () => this._contextSettings(),
        });
        this._sync();

        ctx.addInterval(1000, () => {
            if (this._timer.running)
                this._timer.tick();
        });
        ctx.log('Pomodoro enabled');
    }

    disable() {
        // Controls, the interval and store listeners go by themselves; the
        // timer state is saved so a reload carries on.
        this._ctx.store.set('state', this._timer.serialize());
        this._rings.clear();
        this._row = null;
        this._ctx = null;
        this._timer = null;
        this._control = null;
    }

    // The color of the ring and the menu row's bar.
    _color() {
        if (!this._timer.running)
            return PAUSED_COLOR;
        return this._timer.phase === Phase.FOCUS ? FOCUS_COLOR : BREAK_COLOR;
    }

    // A ring (one per place the control shows): small, with a dot in the
    // middle during a break. Its model is read again on every update().
    _createRing() {
        const ring = this._ctx.meters.create({
            style: 'ring',
            model: () => this._timer && {
                value: this._timer.progress,
                color: this._color(),
                dot: this._timer.phase === Phase.FOCUS ? null : this._color(),
            },
        });
        this._rings.add(ring);
        ring.connect('destroy', () => this._rings.delete(ring));
        return ring;
    }

    _sync() {
        const timer = this._timer;
        const control = this._control;
        if (!timer || !control)
            return;
        control.active = timer.running;
        control.shortText = timer.label;
        control.title = PHASE_NAMES[timer.phase];
        control.subtitle = timer.running ? timer.label : `${timer.label} · Paused`;
        this._rings.forEach(ring => ring.update());
        this._startItem?.setLabel(timer.running ? 'Pause' : 'Start');
        this._startItem?.setIcon(timer.running
            ? 'media-playback-pause-symbolic' : 'media-playback-start-symbolic');
        this._row?.update();
        this._ctx?.store.set('state', timer.serialize());
    }

    _sessionsText() {
        const n = this._timer.completed;
        return n === 1 ? '1 focus session done' : `${n} focus sessions done`;
    }

    _buildMenu(menu) {
        this._startItem = menu.addItem(this._timer.running ? 'Pause' : 'Start',
            () => this._timer.toggle(), {
                icon: this._timer.running
                    ? 'media-playback-pause-symbolic' : 'media-playback-start-symbolic',
            });
        menu.addItem('Skip to Next Phase', () => this._timer.skip(),
            {icon: 'media-skip-forward-symbolic'});
        menu.addItem('Reset', () => this._timer.reset(), {icon: 'view-refresh-symbolic'});
        menu.addSeparator('Focus Length');
        menu.addRadioGroup(FOCUS_CHOICES.map(m => ({value: m, label: `${m} Minutes`})),
            this._timer.durations[Phase.FOCUS], m => this._setFocus(m));
        // "Focus · 15:30 left", the phase's progress, the sessions done.
        this._row = menu.addMeter({
            icon: 'icons/sand-watch-symbolic.svg',
            model: () => this._timer && {
                title: PHASE_NAMES[this._timer.phase],
                text: `${this._timer.label} left`,
                value: this._timer.progress,
                color: this._color(),
                subtitle: this._sessionsText(),
            },
        });
    }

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
                value: this._timer.durations[Phase.FOCUS],
                options: FOCUS_CHOICES.map(m => ({value: m, label: `${m} Minutes`})),
                onChange: m => this._setFocus(m),
            },
        ];
    }

    _setFocus(minutes) {
        this._timer.setDuration(Phase.FOCUS, minutes);
        this._ctx.store.set('durations', this._timer.durations);
        // The menu's radio group and the right-click menu show the new
        // length.
        this._control.rebuildMenu();
        this._control.notifyContextSettingsChanged();
    }

    _phaseEnded(ended, next) {
        if (this._ctx.store.get('notify', true)) {
            this._ctx.notify(`${PHASE_NAMES[ended]} is over`,
                `Next: ${PHASE_NAMES[next]} (${this._timer.durations[next]} min)`);
        }
        this._ctx.log(`${ended} → ${next}`);
    }
}

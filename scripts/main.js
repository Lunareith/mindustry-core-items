// Keep the vanilla CoreItemsDisplay, including its own inventory and reset logic.
if (!Vars.headless && Vars.mobile) {
    Events.on(ClientLoadEvent, cons(function () {
        var info = Vars.ui.hudGroup.find("coreinfo");
        var panel = info && info.find(boolf(function (e) {
            return e instanceof CoreItemsDisplay;
        }));
        if (!panel || !(panel.parent instanceof Collapser) ||
            !(panel.parent.parent instanceof Table)) {
            Log.warn("[Core Items] Unrecognised HUD layout. Leaving it unchanged.");
            return;
        }

        var slot = panel.parent.parent.getCell(panel.parent);
        if (!slot) return;

        var leftHud = Vars.ui.hudGroup.find("overlaymarker");
        var buttons = leftHud && leftHud.find("mobile buttons");
        var waves = leftHud && leftHud.find("waves/editor");
        var performanceHud = leftHud && leftHud.find("fps/ping");
        var rightHud = Vars.ui.hudGroup.find("minimap/position");
        var settings = Core.settings;
        var prefs = Vars.ui.settings.graphics;
        function percent(v) { return v + "%"; }
        function number(v) { return "" + v; }
        prefs.checkPref("lci-enabled", true);
        prefs.sliderPref("lci-scale", 100, 50, 150, 5, percent);
        prefs.sliderPref("lci-columns", 4, 2, 8, 1, number);
        prefs.sliderPref("lci-offset", 0, 0, 100, 2, number);
        prefs.sliderPref("lci-opacity", 60, 0, 100, 5, percent);

        // Occupy the original row between the pause indicator and core alerts.
        // The outer table reserves the scaled height. Only the panel is scaled.
        var row = new Table();
        row.name = "lci-row";
        row.touchable = Touchable.disabled;
        var frame = new WidgetGroup();
        var box = row.add(frame).size(0);
        var after = new Element();
        var enabled = true;
        var count = -1, columns = 4, opacity = -1;
        var screen = -1, checkAt = 0, shade;
        var left = 0, right = 0, below = 0;
        var scale = 1, offset = 0;

        // The vanilla banner is a separate HUD layer. Its visibility predicate
        // handles multiplayer, HUD hiding, and the campaign sector-loss message.
        var paused = Vars.ui.hudGroup.find("paused");
        var home = paused && paused.getCells().size ? paused.getCells().first() : null;
        var banner = home && home.get();
        var pauseGap = info.getCells().first().get();
        var spacer = pauseGap instanceof Collapser && pauseGap.getChildren().size
            ? pauseGap.getChildren().first() : null;
        var heightCell = spacer instanceof Table && spacer.getCells().size === 1
            ? spacer.getCells().first() : null;
        var canDock = !!(heightCell && !heightCell.get() && banner instanceof Table &&
            banner.getCells().size && banner.getCells().size <= 2 &&
            banner.getCells().first().get() instanceof Label);
        var gapHeight = canDock ? heightCell.minHeight() / Scl.scl() : 0;
        var sideCell = canDock && banner.getCells().size === 2 ? banner.getCells().get(1) : null;
        var side = sideCell && sideCell.get();
        var dock = new WidgetGroup();
        var dockCell = row.row().add(dock).size(0);
        var docked = false;
        var wasTransform = canDock && banner.isTransform();

        function layoutPause(show, pixels, unit) {
            if (show !== docked) {
                // Preserve the vanilla Collapser's position in the update order.
                // Reattaching it can briefly restore a stale gap on resume.
                heightCell.height(show ? 0 : gapHeight);
                spacer.invalidateHierarchy();
                if (show) {
                    if (side) sideCell.clearElement();
                    dock.addChild(banner);
                    banner.setTransform(true);
                    banner.setPosition(0, 0);
                } else {
                    home.setElement(banner);
                    if (side) sideCell.setElement(side);
                    banner.setScale(1);
                    banner.setTransform(wasTransform);
                    dockCell.size(0);
                    paused.invalidateHierarchy();
                }
                docked = show;
            }
            if (show) {
                // Match the rendered inventory width even when the grid is scaled.
                var base = Math.max(pixels, banner.getPrefWidth());
                var ratio = pixels / base;
                var height = home.minHeight() || 36 * unit;
                banner.setSize(base, height);
                banner.setScale(ratio);
                dockCell.size(pixels / unit, height * ratio / unit);
            }
        }

        // The game recreates the icon/label pairs when it discovers a new item.
        // Only reflow these same actors for a non-default grid or a setting change.
        function reflow(cols) {
            var actors = panel.getChildren().copy();
            panel.clearChildren();
            for (var i = 0; i < actors.size; i += 2) {
                panel.add(actors.get(i)).size(Vars.iconSmall).padRight(3);
                panel.add(actors.get(i + 1)).padRight(3).minWidth(52).left();
                if ((i / 2 + 1) % cols === 0) panel.row();
            }
        }

        function refresh() {
            var n = panel.getChildren().size;
            var width = info.getWidth() || Core.graphics.getWidth();
            var now = Time.millis();
            var rebuilt = n !== count;
            // Check pause transitions every frame, independently of preferences.
            var showing = canDock && paused.visible && !Core.graphics.isPortrait();
            if (!rebuilt && width === screen && now < checkAt &&
                !!(showing && enabled && n) === docked) return;
            checkAt = now + 200;

            // Arc keeps the FPS column in the overlay's preferred width even
            // when hidden. Only reserve the visible menu and wave stack then.
            var lw = 0;
            if (leftHud && leftHud.visible) {
                lw = leftHud.getPrefWidth();
                if (performanceHud && !performanceHud.visible && buttons && waves) {
                    var controls = Math.max(buttons.getWidth(), waves.getWidth());
                    if (controls > 0) lw = controls;
                }
            }
            var rw = rightHud && rightHud.visible ? rightHud.getPrefWidth() : 0;
            var bottom = Math.max(lw ? leftHud.getPrefHeight() : 0,
                                  rw ? rightHud.getPrefHeight() : 0);
            var on = settings.getBool("lci-enabled", true);
            var cols = settings.getInt("lci-columns", 4);
            var zoom = settings.getInt("lci-scale", 100) / 100;
            var top = settings.getInt("lci-offset", 0);
            var alpha = settings.getInt("lci-opacity", 60);
            var show = !!(showing && on && n);
            if (!rebuilt && show === docked && width === screen && lw === left && rw === right &&
                bottom === below && on === enabled && cols === columns &&
                zoom === scale && top === offset && alpha === opacity) return;

            if (n && (rebuilt ? cols !== 4 : cols !== columns)) reflow(cols);
            if (alpha !== opacity) {
                shade = alpha === 60 ? Styles.black6 : Tex.whiteui.tint(0, 0, 0, alpha / 100);
            }
            count = n;
            screen = width;
            left = lw;
            right = rw;
            below = bottom;
            columns = cols;
            scale = zoom;
            opacity = alpha;
            enabled = on;
            panel.visible = enabled;
            offset = top;

            var unit = Scl.scl();
            var pixels = 0;
            if (enabled && n) {
                panel.setBackground(shade);
                var w = panel.getPrefWidth(), h = panel.getPrefHeight();
                // Keep both rows on the same centre line. Reserve equal room on
                // each side, then move down if the remaining strip is too narrow.
                var gap = 5 * unit;
                var free = width - 2 * (Math.max(left, right) + gap);
                var lower = free < w * Math.min(0.75, scale);
                var fit = Math.min(scale, (lower ? width * 0.94 : free) / Math.max(1, w));
                panel.setSize(w, h);
                panel.setScale(fit);
                pixels = w * fit;
                box.size(pixels / unit, h * fit / unit).padTop(offset + (lower ? (below + gap) / unit : 0));
            } else {
                box.size(0).padTop(0);
            }
            layoutPause(show, pixels, unit);
            row.invalidateHierarchy();
        }

        Events.on(ResetEvent, cons(function () { count = -1; }));
        panel.setTransform(true);
        panel.setOrigin(0, 0);
        panel.setPosition(0, 0);
        frame.addChild(panel);
        // Run after vanilla updates, outside its child iteration.
        after.update(run(refresh));
        frame.addChild(after);
        slot.setElement(row);
        row.invalidateHierarchy();
    }));
}

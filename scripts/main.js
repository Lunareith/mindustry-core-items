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

        // Reserve the scaled inventory height above an optional status line.
        var row = new Table();
        row.name = "lci-row";
        row.touchable = Touchable.disabled;
        var frame = new WidgetGroup();
        frame.touchable = Touchable.disabled;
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

        // Keep the native damage timer and visibility predicates running. Only
        // replace the animated container's contents while the HUD is docked.
        var group = panel.parent.parent;
        var cells = group.getCells();
        var alert = cells.size === 2 ? cells.get(1).get() : null;
        var notice = alert instanceof Collapser && alert.getChildren().size === 1
            ? alert.getChildren().first() : null;
        var attackText = notice instanceof Table && notice.getCells().size === 1
            ? notice.getCells().first().get() : null;
        canDock = !!(canDock && attackText instanceof Label);
        var pauseText = canDock ? banner.getCells().first().get() : null;
        var placeholder = new Table();
        var dock = new WidgetGroup();
        dock.touchable = Touchable.childrenOnly;
        var dockCell = row.row().add(dock).size(0);
        var docked = false, collapsed = null;
        var pauseTransform = canDock && banner.isTransform();
        var attackTransform = canDock && notice.isTransform();
        var current = null, target = null, opacityAtStart = 1, fadeAlpha = 1, started = 0;
        var statusHeight = 0, statusWidth = 0;
        var halfFade = 60; // milliseconds per half, independent of game speed

        function syncAlert() {
            if (collapsed === alert.isCollapsed()) return;
            collapsed = alert.isCollapsed();
            // A zero-height placeholder cannot finish a vanilla slide action.
            alert.clearActions();
            alert.setCollapsed(collapsed, false);
            alert.touchable = Touchable.disabled;
        }

        function setDock(active) {
            docked = active;
            heightCell.height(active ? 0 : gapHeight);
            spacer.invalidateHierarchy();
            if (active) {
                if (side) sideCell.clearElement();
                alert.setTable(placeholder);
                syncAlert();
                dock.addChild(banner);
                dock.addChild(notice);
                banner.visible = notice.visible = false;
                banner.setTransform(true);
                notice.setTransform(true);
                banner.setPosition(0, 0);
                notice.setPosition(0, 0);
            } else {
                current = target = collapsed = null;
                dockCell.size(0);
                row.touchable = Touchable.disabled;
                banner.visible = notice.visible = true;
                pauseText.color.a = attackText.color.a = 1;
                banner.setScale(1);
                notice.setScale(1);
                banner.setTransform(pauseTransform);
                notice.setTransform(attackTransform);
                home.setElement(banner);
                if (side) sideCell.setElement(side);
                alert.setTable(notice);
                alert.clearActions();
                alert.setCollapsed(alert.isCollapsed(), false);
                paused.invalidateHierarchy();
            }
        }

        function layoutStatus(active, pixels, unit) {
            if (active !== docked) setDock(active);
            if (!active) return;
            // Size both states identically, even with a narrow inventory or
            // a long translation. Only one background is ever drawn.
            var base = Math.max(pixels, banner.getPrefWidth(), notice.getPrefWidth());
            var ratio = pixels / base;
            var height = home.minHeight() || 36 * unit;
            banner.setSize(base, height);
            notice.setSize(base, height);
            banner.setScale(ratio);
            notice.setScale(ratio);
            statusWidth = pixels / unit;
            statusHeight = height * ratio / unit;
            if (target) dockCell.size(statusWidth, statusHeight);
        }

        function updateStatus(now) {
            syncAlert();
            var next = paused.visible ? banner : (collapsed ? null : notice);
            if (!!target !== !!next) {
                if (next) dockCell.size(statusWidth, statusHeight);
                else dockCell.size(0);
                row.invalidateHierarchy();
                current = target = next;
                opacityAtStart = 1;
                started = now;
            } else if (next === target && fadeAlpha === 1 && current === target) {
                return;
            } else if (next !== target) {
                // Reverse from the last visible opacity on rapid taps.
                opacityAtStart = current === next ? fadeAlpha : -fadeAlpha;
                target = next;
                started = now;
            }
            var progress = opacityAtStart + Math.max(0, now - started) / halfFade;
            if (progress >= 0) current = target;
            fadeAlpha = Math.min(1, Math.abs(progress));
            // Hidden tables skipped act() this frame. Refresh their native
            // colour / text before the first visible frame.
            if (current && !current.visible) current.act(0);
            banner.visible = current === banner;
            notice.visible = current === notice;
            pauseText.color.a = banner.visible ? fadeAlpha : 1;
            attackText.color.a = notice.visible ? fadeAlpha : 1;
            row.touchable = notice.visible && target === notice
                ? Touchable.childrenOnly : Touchable.disabled;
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

        function refresh(now) {
            var n = panel.getChildren().size;
            var width = info.getWidth() || Core.graphics.getWidth();
            var rebuilt = n !== count;
            var showing = canDock && !Core.graphics.isPortrait();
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
            layoutStatus(show, pixels, unit);
            row.invalidateHierarchy();
        }

        // Vanilla top notifications live directly under the scene root. Match
        // their layout AND action sequence, leaving positioned popups alone.
        var hud = Vars.ui.hudGroup;
        var stackBottom = -1;
        var topCenter = Align.top | Align.center;

        function hudBottom() {
            // Hidden boss and mission rows still contribute to preferred height.
            // Measure the visible rows after the HUD has updated this frame.
            hud.validate();
            info.validate();
            var actors = info.getChildren();
            var bottom = 0;
            for (var i = 0; i < actors.size; i++) {
                var part = actors.get(i);
                if (part.visible && part.getHeight() > 0) {
                    bottom = Math.max(bottom, info.getHeight() - part.y);
                }
            }
            return bottom;
        }

        function followNotification(outer, body, sliding) {
            var original = outer.getMarginTop();
            var touch = outer.touchable;
            var moving = false;
            var follower = new Element();
            follower.touchable = Touchable.disabled;
            // A child acts after its parent's actions, including translateBy.
            // It goes away with the toast, without replacing any game callbacks.
            follower.update(run(function () {
                if (!outer.parent || body.parent !== outer) return;
                var unit = Scl.scl();
                var active = hud.visible && info.visible && enabled && count > 0;
                if (moving !== active) {
                    moving = active;
                    if (sliding) {
                        outer.setClip(active);
                        outer.touchable = active ? Touchable.disabled : touch;
                    }
                    if (!active) {
                        body.translation.y = 0;
                        outer.marginTop(original / unit);
                        outer.invalidate();
                    }
                }
                if (!active) return;
                if (stackBottom < 0) stackBottom = hudBottom();
                var h = body.getPrefHeight();
                var slide = sliding ? outer.translation.y : 0;
                // Cancel the parent translation at the clip edge only. The
                // content still follows the game's original easing and timing.
                var margin = stackBottom + (sliding ? 4 * unit + slide : 0);
                if (sliding) body.translation.y = slide;
                if (Math.abs(outer.getMarginTop() - margin) > 0.01) {
                    outer.marginTop(margin / unit);
                    outer.invalidate();
                }
                // Only reserve the visible portion when two slides overlap.
                stackBottom += sliding ? Math.max(0, h - slide) + 4 * unit : h + 10 * unit;
            }));
            outer.addChild(follower);
        }

        function scanNotifications() {
            stackBottom = -1;
            if (!info.visible || !enabled || count <= 0) return;
            var roots = Core.scene.getElements();
            for (var i = 0; i < roots.size; i++) {
                var t = roots.get(i);
                if (!(t instanceof Table) || t.name != null || !t.hasActions() ||
                    t.getAlign() !== topCenter || t.getBackground() != null ||
                    t.getChildren().size !== 1 || t.getCells().size !== 1) continue;
                var seq = t.getActions().first();
                if (!(seq instanceof SequenceAction)) continue;
                var steps = seq.getActions();
                var body = t.getCells().first().get();
                if (body instanceof Table && body.getBackground() === Tex.button &&
                    body.getCells().size === 2 && body.getCells().get(1).get() instanceof Label &&
                    steps.size >= 2 && steps.first() instanceof TranslateByAction) {
                    followNotification(t, body, true);
                } else if (t.touchable === Touchable.disabled &&
                    ((body instanceof Label && steps.size === 2) ||
                     (body instanceof Table && body.getBackground() === Styles.black3 &&
                      steps.size === 3 && steps.first() instanceof DelayAction)) &&
                    steps.get(steps.size - 2) instanceof AlphaAction &&
                    steps.peek() instanceof RemoveActorAction) {
                    followNotification(t, body, false);
                }
            }
        }

        var scanner = new Element();
        scanner.touchable = Touchable.disabled;
        scanner.update(run(scanNotifications));
        hud.addChild(scanner);

        Events.on(ResetEvent, cons(function () { count = -1; }));
        panel.setTransform(true);
        panel.setOrigin(0, 0);
        panel.setPosition(0, 0);
        frame.addChild(panel);
        // Run after vanilla updates, outside its child iteration.
        slot.setElement(row);
        after.update(run(function () {
            var now = Time.millis();
            refresh(now);
            if (docked) updateStatus(now);
        }));
        group.addChild(after);
        row.invalidateHierarchy();
    }));
}

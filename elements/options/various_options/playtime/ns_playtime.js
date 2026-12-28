/* Temps de jeu total pour les jeux non-Steam */
(() => {
    "use strict";

    const storageKey = "minimal-dark.non-steam-playtime.v1";
    const fortnight = 14 * 24 * 60 * 60 * 1000;
    const gtaId = 2302487737;
    const gtaInitialMinutes = 123;
    const gtaInitialDate = new Date(2026, 11, 13).getTime();

    let history = {};
    let refreshing = false;

    try {
        history = JSON.parse(localStorage.getItem(storageKey) || "{}") ?? {};
    } catch (error) {
        console.warn("[Minimal Dark] Playtime history unavailable.", error);
    }

    const playtimeUnits = {
        "en": { h: "hrs", m: "min" },
        "de": { h: "Std.", m: "Min." },
        "fr": { h: "heures", m: "minute(s)" },
        "es": { h: "h", m: "min" },
        "es-419": { h: "h", m: "min" },
        "it": { h: "ore", m: "min" },
        "pt": { h: "h", m: "min" },
        "pt-br": { h: "h", m: "min" },
        "pl": { h: "godz.", m: "min" },
        "ru": { h: "ч.", m: "мин." },
        "zh-cn": { h: "小时", m: "分钟" },
        "zh-tw": { h: "小時", m: "分鐘" },
        "ja": { h: "時間", m: "分", space: "" },
        "ko": { h: "시간", m: "분", space: "" },
        "bg": { h: "ч.", m: "мин." },
        "cs": { h: "h", m: "min" },
        "da": { h: "timer", m: "min." },
        "nl": { h: "uur", m: "min." },
        "fi": { h: "tuntia", m: "min" },
        "el": { h: "ώρες", m: "λεπτά" },
        "hu": { h: "óra", m: "perc" },
        "no": { h: "timer", m: "min" },
        "ro": { h: "ore", m: "minute" },
        "sv": { h: "timmar", m: "minuter" },
        "tr": { h: "saat", m: "dakika" },
        "uk": { h: "год", m: "хв" },
        "id": { h: "jam", m: "menit" },
        "ms": { h: "jam", m: "min" },
        "th": { h: "ชั่วโมง", m: "นาที" },
        "vi": { h: "tiếng", m: "phút" }
    };

    function getPlaytimeUnits() {
        const locale = document.documentElement.lang || navigator.language || "en-US";
        const normalizedLocale = locale.toLowerCase();
        const shortLang = normalizedLocale.split("-")[0];
        const units = playtimeUnits[normalizedLocale] || playtimeUnits[shortLang] || playtimeUnits.en;

        return {
            locale,
            hours: units.h,
            minutes: units.m,
            space: units.space ?? " "
        };
    }

    function formatPlaytime(minutes) {
        const units = getPlaytimeUnits();
        return minutes >= 120
        ? `${(minutes / 60).toLocaleString(units.locale, { maximumFractionDigits: 1 })}${units.space}${units.hours}`
        : `${minutes.toLocaleString(units.locale)}${units.space}${units.minutes}`;
    }

    function getPlaytimeBlockAppId(block) {
        const image = block.querySelector("img[src]");
        const match = image && new URL(image.src).pathname.match(
            /^\/customimages\/(\d+)(?:_[a-z0-9]+)?\.[a-z0-9]+$/i
        );

        if (match) return Number(match[1]);

        const reactKey = Object.keys(block).find(key => key.startsWith("__reactFiber$"));

        for (let fiber = block[reactKey]; fiber; fiber = fiber.return) {
            const props = fiber.memoizedProps;
            const appId = Number(props?.overview?.appid ?? props?.appid ?? props?.appId);
            if (Number.isInteger(appId) && appId > 0) return appId;
        }
    }

    function updatePlaytimeLabels() {
        const units = getPlaytimeUnits();
        const escapeRegex = str => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const unitPattern = `${escapeRegex(units.hours)}|${escapeRegex(units.minutes)}`;
        const leadingValueRegex = new RegExp(
            `^(\\s*)\\d+(?:[.,\\s]\\d+)*\\s*(?:${unitPattern})`,
            "u"
        );

        for (const totalLabel of document.querySelectorAll(".vUYEotW5MJo-")) {
            const labels = totalLabel.parentElement;
            const recentLabel = labels?.querySelector(".TWe-fCnvkV0-");
            if (!recentLabel) continue;

            const block = totalLabel.closest(".tl3IX5nnQlU-") ?? labels;
            const entry = history[getPlaytimeBlockAppId(block)];
            if (!entry) continue;

            const recent = getRecentMinutes(entry, Date.now());
            const fields = [
                [recentLabel, recent],
                [totalLabel, entry.total]
            ];

            for (const [label, minutes] of fields) {
                const value = formatPlaytime(minutes);
                const text = /[:：]/.test(label.textContent)
                    ? label.textContent.replace(/([:：]\s*).+$/u, (_, separator) => `${separator}${value}`)
                    : label.textContent.replace(leadingValueRegex, (_, lead) => `${lead}${value}`);

                if (label.textContent !== text) label.textContent = text;
            }
        }
    }

    function getRecentMinutes(entry, now) {
        const cutoff = now - fortnight;
        return entry.sessions.reduce(
            (sum, session) => session.time > cutoff ? sum + session.minutes : sum,
            0
        );
    }

    function applyPlaytime(overview, entry, now) {
        const recent = getRecentMinutes(entry, now);

        if (overview.minutes_playtime_forever !== entry.total) {
            Reflect.set(overview, "minutes_playtime_forever", entry.total);
        }

        if (overview.minutes_playtime_last_two_weeks !== recent) {
            Reflect.set(overview, "minutes_playtime_last_two_weeks", recent);
        }
    }

    function readPlaytime(apps, appId) {
        return new Promise(resolve => {
            let subscription;
            let finished = false;

            function finish(minutes) {
                if (finished) return;
                finished = true;
                clearTimeout(timeout);
                subscription?.unregister?.();
                resolve(minutes);
            }

            const timeout = setTimeout(finish, 2000);

            try {
                subscription = apps.RegisterForAppDetails(appId, details => {
                    const minutes = details?.nPlaytimeForever;
                    if (Number.isInteger(minutes) && minutes >= 0) finish(minutes);
                });

                if (finished) subscription?.unregister?.();
            } catch {
                finish();
            }
        });
    }

    async function refresh() {
        const steamWindow = window.appStore ? window : window.opener;
        const store = steamWindow?.appStore;
        const apps = steamWindow?.SteamClient?.Apps;
        const allApps = store?.allApps;

        if (refreshing || !allApps || !apps?.RegisterForAppDetails) return;

        refreshing = true;
        let changed = false;

        try {
            const shortcuts = Array.from(
                typeof allApps.values === "function" ? allApps.values() : allApps
            ).filter(overview => overview?.BIsShortcut?.() ?? overview?.app_type === 1073741824);

            const now = Date.now();

            for (const shortcut of shortcuts) {
                const entry = history[shortcut.appid];
                if (!entry) continue;

                const overview = store.GetAppOverviewByAppID?.(shortcut.appid) ?? shortcut;
                applyPlaytime(overview, entry, now);
            }

            updatePlaytimeLabels();

            for (let index = 0; index < shortcuts.length; index += 4) {
                await Promise.all(shortcuts.slice(index, index + 4).map(async shortcut => {
                    const id = shortcut.appid;
                    const total = await readPlaytime(apps, id);
                    if (total === undefined) return;

                    const time = Date.now();
                    let entry = history[id];

                    if (!entry || total < entry.total) {
                        entry = history[id] = { total, sessions: [] };
                        changed = true;
                    } else if (total > entry.total) {
                        entry.sessions.push({ time, minutes: total - entry.total });
                        entry.total = total;
                        changed = true;
                    }

                    if (Number(id) === gtaId && !entry.gtaInitialApplied && total >= gtaInitialMinutes) {
                        entry.gtaInitialApplied = true;

                        if (gtaInitialDate > time - fortnight && gtaInitialDate <= time) {
                            entry.sessions.push({
                                time: gtaInitialDate,
                                minutes: gtaInitialMinutes
                            });
                        }

                        changed = true;
                    }

                    const recent = entry.sessions.filter(session => session.time > time - fortnight);
                    if (recent.length !== entry.sessions.length) {
                        entry.sessions = recent;
                        changed = true;
                    }

                    const overview = store.GetAppOverviewByAppID?.(id) ?? shortcut;
                    applyPlaytime(overview, entry, time);
                }));
            }

            updatePlaytimeLabels();

            if (changed) localStorage.setItem(storageKey, JSON.stringify(history));
        } catch (error) {
            console.warn("[Minimal Dark] Shortcut playtime update failed.", error);
        } finally {
            refreshing = false;
        }
    }

    let labelUpdateScheduled = false;

    const observer = new MutationObserver(() => {
        if (labelUpdateScheduled) return;
        labelUpdateScheduled = true;

        requestAnimationFrame(() => {
            labelUpdateScheduled = false;
            updatePlaytimeLabels();
        });
    });

    observer.observe(document.documentElement, {
        childList: true,
        subtree: true,
        characterData: true
    });

    refresh();
    setTimeout(refresh, 500);
    setTimeout(refresh, 1500);
    setTimeout(refresh, 3000);
    setInterval(refresh, 15000);
})();

/* Indique sur le bouton Téléchargements lorsqu'un ou plusieurs téléchargements sont disponibles. */
(() => {
    "use strict";

    clearInterval(globalThis.__mdDownloadsIndicatorTimer);
    globalThis.__mdDownloadsIndicatorObserver?.disconnect?.();

    if (Array.isArray(globalThis.__mdDownloadsIndicatorCleanups)) {
        for (const cleanup of globalThis.__mdDownloadsIndicatorCleanups) {
            try {
                cleanup();
            } catch {}
        }
    }

    const cleanups = [];
    globalThis.__mdDownloadsIndicatorCleanups = cleanups;

    const BUTTON_SELECTOR = ".ip-YZhijAMZcuRoXBGiye";
    const ACTIVE_SELECTOR = "._2VtAqT03BpBsVdmxwptn9D";
    const QUEUE_TEXT_SELECTOR = "._3wJnTtcTLEp0R7eQj_mK8Y";
    const LOCAL_CLIENT_ID = "0";

    let cachedOverview = null;
    let cachedItems = null;
    let storeSubscribed = false;
    let steamClientSubscribed = false;

    const getDownloadsStore = () => {
        try {
            return window.downloadsStore || window.opener?.downloadsStore || null;
        } catch {
            return null;
        }
    };

    const getSteamDownloadsApi = () => {
        try {
            return window.SteamClient?.Downloads || window.opener?.SteamClient?.Downloads || null;
        } catch {
            return null;
        }
    };

    const registerCleanup = (handle) => {
        if (!handle) return;

        cleanups.push(() => {
            if (typeof handle === "function") {
                handle();
            } else if (typeof handle.Unregister === "function") {
                handle.Unregister();
            } else if (typeof handle.unregister === "function") {
                handle.unregister();
            }
        });
    };

    function subscribeEvents() {
        if (!storeSubscribed) {
            try {
                const store = getDownloadsStore();
                if (store && typeof store.RegisterForDownloadItemsUpdate === "function") {
                    const handle = store.RegisterForDownloadItemsUpdate(() => scheduleUpdate());
                    registerCleanup(handle);
                    storeSubscribed = true;
                }
            } catch {}
        }

        if (!steamClientSubscribed) {
            try {
                const downloadsApi = getSteamDownloadsApi();
                if (downloadsApi) {
                    if (typeof downloadsApi.RegisterForDownloadOverview === "function") {
                        const handle = downloadsApi.RegisterForDownloadOverview((overview) => {
                            if (overview && String(overview.remote_client_id ?? LOCAL_CLIENT_ID) === LOCAL_CLIENT_ID) {
                                cachedOverview = overview;
                                scheduleUpdate();
                            }
                        });
                        registerCleanup(handle);
                    }

                    if (typeof downloadsApi.RegisterForDownloadItems === "function") {
                        const handle = downloadsApi.RegisterForDownloadItems((_isDownloading, downloadItems) => {
                            if (Array.isArray(downloadItems)) {
                                const localEntry = downloadItems.find(
                                    (entry) => entry && String(entry.remote_client_id ?? LOCAL_CLIENT_ID) === LOCAL_CLIENT_ID
                                );
                                if (localEntry && Array.isArray(localEntry.item_data)) {
                                    cachedItems = localEntry.item_data;
                                    scheduleUpdate();
                                }
                            }
                        });
                        registerCleanup(handle);
                    }

                    steamClientSubscribed = true;
                }
            } catch {}
        }
    }

    function computeStateFromItems(items, overview, button) {
        let isActive = Boolean(button.querySelector(ACTIVE_SELECTOR));

        if (overview && overview.update_appid && overview.update_appid !== 0 && !overview.paused) {
            isActive = true;
        }

        const pendingItems = items.filter((item) => item && !item.completed);
        const availableCount = pendingItems.length;

        const queuedCount = pendingItems.filter(
            (item) => item.queue_index !== -1 && item.deferred_time == 0
        ).length;

        const isPaused = Boolean(
            overview?.paused && (overview.update_appid !== 0 || queuedCount > 0)
        );

        return { isActive, availableCount, isPaused };
    }

    function getDownloadState(button) {
        let isActive = Boolean(button.querySelector(ACTIVE_SELECTOR));
        let availableCount = 0;
        let isPaused = false;
        let usedStore = false;

        try {
            const store = getDownloadsStore();

            if (store) {
                const overview = store.LocalDownloadOverview || cachedOverview;
                const localItems = store.m_DownloadItems?.get?.(LOCAL_CLIENT_ID);

                if (Array.isArray(localItems)) {
                    usedStore = true;
                    return computeStateFromItems(localItems, overview, button);
                }

                if (overview && overview.update_appid && overview.update_appid !== 0 && !overview.paused) {
                    isActive = true;
                }

                const queued = Array.isArray(store.QueuedTransfers)
                    ? store.QueuedTransfers.filter((item) => item && !item.completed).length
                    : 0;

                const scheduled = Array.isArray(store.ScheduledTransfers)
                    ? store.ScheduledTransfers.filter((item) => item && !item.completed).length
                    : 0;

                const unqueued = Array.isArray(store.UnqueuedTransfers)
                    ? store.UnqueuedTransfers.filter((item) => item && !item.completed).length
                    : 0;

                availableCount = queued + scheduled + unqueued;
                isPaused = Boolean(overview?.paused && (overview.update_appid !== 0 || queued > 0));
                usedStore = true;
            }
        } catch {
            usedStore = false;
        }

        if (!usedStore && (cachedItems || cachedOverview)) {
            usedStore = true;

            if (Array.isArray(cachedItems)) {
                return computeStateFromItems(cachedItems, cachedOverview, button);
            }

            if (cachedOverview && cachedOverview.update_appid && cachedOverview.update_appid !== 0) {
                if (cachedOverview.paused) {
                    isPaused = true;
                    availableCount = 1;
                } else {
                    isActive = true;
                }
            }
        }

        if (!usedStore) {
            const text = button.querySelector(QUEUE_TEXT_SELECTOR)?.textContent?.trim() || "";
            const nums = text.match(/\d+/g);

            if (nums && nums.length >= 2) {
                availableCount = Math.max(0, parseInt(nums[1], 10) - parseInt(nums[0], 10));
            } else if (nums && nums.length === 1) {
                availableCount = parseInt(nums[0], 10);
                isPaused = true;
            }
        }

        return { isActive, availableCount, isPaused };
    }

    function updateButton() {
        if (!storeSubscribed || !steamClientSubscribed) {
            subscribeEvents();
        }

        const button = document.querySelector(BUTTON_SELECTOR);
        if (!button) return;

        const { isActive, availableCount, isPaused } = getDownloadState(button);

        if (!isActive && availableCount > 0) {
            const countText = availableCount > 99 ? "99+" : String(availableCount);
            const pausedText = isPaused ? "true" : "false";

            if (button.dataset.mdDownloadsAvailable !== "true") {
                button.dataset.mdDownloadsAvailable = "true";
            }
            if (button.dataset.mdDownloadsCount !== countText) {
                button.dataset.mdDownloadsCount = countText;
            }
            if (button.dataset.mdDownloadsPaused !== pausedText) {
                button.dataset.mdDownloadsPaused = pausedText;
            }
        } else {
            if ("mdDownloadsAvailable" in button.dataset) {
                delete button.dataset.mdDownloadsAvailable;
            }
            if ("mdDownloadsCount" in button.dataset) {
                delete button.dataset.mdDownloadsCount;
            }
            if ("mdDownloadsPaused" in button.dataset) {
                delete button.dataset.mdDownloadsPaused;
            }
        }
    }

    let rafScheduled = false;

    const scheduleUpdate = () => {
        if (rafScheduled) return;
        rafScheduled = true;

        requestAnimationFrame(() => {
            rafScheduled = false;
            updateButton();
        });
    };

    const start = () => {
        subscribeEvents();
        updateButton();

        const observer = new MutationObserver(() => {
            if (document.querySelector(BUTTON_SELECTOR)) {
                scheduleUpdate();
            }
        });

        observer.observe(document.documentElement, {
            childList: true,
            subtree: true,
            characterData: true
        });

        globalThis.__mdDownloadsIndicatorObserver = observer;
        globalThis.__mdDownloadsIndicatorTimer = setInterval(updateButton, 2000);
    };

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", start, { once: true });
    } else {
        start();
    }
})();

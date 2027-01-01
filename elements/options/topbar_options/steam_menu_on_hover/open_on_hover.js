/* Option : ouvre les menus au survol au lieu du clic et désactive le clic. */
(() => {
    "use strict";

    const topbarChannelName = "minimal-dark-topbar-menu-hover";
    const createTopbarChannel = () =>
        typeof BroadcastChannel === "function"
            ? new BroadcastChannel(topbarChannelName)
            : null;

    const instanceKey = "__minimalDarkMenuHover";
    const activeControlKey = "__minimalDarkActiveHoverControl";
    const popupRoot = document.documentElement;
    const ownerWindow = window.opener;
    const ownerControl = ownerWindow?.[activeControlKey] ?? null;

    globalThis[instanceKey]?.stop?.();

    const isNotificationsPopup =
        popupRoot.classList.contains("Notifications_Menu") ||
        popupRoot.className.includes("Notifications");

    const topbarPopup = isNotificationsPopup
        ? "notifications"
        : popupRoot.classList.contains("Account_Menu") ? "profile" : null;

    const isPointInsideNotification = (x, y) => {
        const parts = document.querySelectorAll(
            ":is(.NotificationHeader,.JX7h-dItcEs-), :is(.NotificationsMenuScrollable,.pAjxqLDkSFs-)"
        );

        if (!parts.length) return true;

        return [...parts].some(element => {
            const rect = element.getBoundingClientRect();
            return x >= rect.left && x <= rect.right &&
                y >= rect.top && y <= rect.bottom;
        });
    };

    const isDirectHoverPopup = ownerControl?.matches?.(
        ":is(.RootMenuButton,.ytSNyYnMij4-), :is(.NotificationsButton,.NrXJnE7n0oc-), :is(.AccountMenu,.VqBHOVNze5M-,.oKtxLvvf5PA-)"
    ) === true;

    if (topbarPopup) {
        const channel = createTopbarChannel();
        let pointerInside = false;
        let closeTimer = null;

        const cancelClose = () => {
            clearTimeout(closeTimer);
            closeTimer = null;
        };

        const queueClose = () => {
            if (closeTimer !== null) return;

            closeTimer = setTimeout(() => {
                closeTimer = null;
                if (!pointerInside) window.SteamClient?.Window?.Close?.();
            }, 200);
        };

        const handlePopupMove = event => {
            const inside = !isNotificationsPopup ||
                isPointInsideNotification(event.clientX, event.clientY);

            if (inside) {
                if (!pointerInside) {
                    channel?.postMessage({
                        menu: topbarPopup,
                        action: "popup-entered",
                        x: event.screenX,
                        y: event.screenY
                    });
                }
                pointerInside = true;
                cancelClose();
            } else if (pointerInside) {
                pointerInside = false;
                queueClose();
            }
        };

        const handlePopupLeave = () => {
            if (!pointerInside) return;

            pointerInside = false;
            queueClose();
        };

        const handleTopbarMessage = ({ data }) => {
            if (data?.menu !== topbarPopup) return;

            if (data.action === "left-button") {
                if (!pointerInside) queueClose();
            } else if (data.action === "entered-button") {
                cancelClose();
            }
        };

        const stop = () => {
            cancelClose();
            channel?.close();
            document.removeEventListener("pointermove", handlePopupMove, true);
            popupRoot.removeEventListener("pointerleave", handlePopupLeave);
            window.removeEventListener("pagehide", stop);
        };

        channel?.addEventListener("message", handleTopbarMessage);
        document.addEventListener("pointermove", handlePopupMove, true);
        popupRoot.addEventListener("pointerleave", handlePopupLeave);
        window.addEventListener("pagehide", stop);
        globalThis[instanceKey] = { stop };
        return;
    }

    if (isDirectHoverPopup && ownerWindow) {
        let outsideChecks = 0;
        let closing = false;
        let lastControl = ownerControl;
        let notificationPointerInside = true;

        const handleNotificationPointerMove = event => {
            notificationPointerInside = isPointInsideNotification(
                event.clientX,
                event.clientY
            );
        };

        const handleNotificationPointerLeave = () => {
            notificationPointerInside = false;
        };

        const clearOwnerState = () => {
            if (ownerWindow[activeControlKey] === lastControl) {
                ownerWindow[activeControlKey] = null;
            }
        };

        if (isNotificationsPopup) {
            document.addEventListener(
                "pointermove",
                handleNotificationPointerMove,
                true
            );

            popupRoot.addEventListener(
                "pointerleave",
                handleNotificationPointerLeave
            );
        }

        const hoverWatcher = setInterval(() => {
            const control =
                ownerWindow[activeControlKey] ?? lastControl;

            const popupHovered = isNotificationsPopup
                ? notificationPointerInside
                : popupRoot.matches(":hover");

            const controlHovered =
                control?.isConnected === true &&
                control.matches(":hover");

            if (popupHovered || controlHovered) {
                lastControl = control;
                outsideChecks = 0;
                closing = false;
                return;
            }

            if (++outsideChecks < 4 || closing) return;

            closing = true;

            if (
                control?.isConnected === true &&
                (
                    ownerWindow[activeControlKey] == null ||
                    ownerWindow[activeControlKey] === control
                )
            ) {
                clearOwnerState();
                control.click();
            } else {
                window.SteamClient?.Window?.Close?.();
            }
        }, 50);

        const handleVisibilityChange = () => {
            if (document.hidden) clearOwnerState();
        };

        document.addEventListener(
            "visibilitychange",
            handleVisibilityChange
        );

        window.addEventListener("pagehide", clearOwnerState);

        globalThis[instanceKey] = {
            stop: () => {
                clearInterval(hoverWatcher);

                document.removeEventListener(
                    "pointermove",
                    handleNotificationPointerMove,
                    true
                );

                popupRoot.removeEventListener(
                    "pointerleave",
                    handleNotificationPointerLeave
                );

                document.removeEventListener(
                    "visibilitychange",
                    handleVisibilityChange
                );

                window.removeEventListener(
                    "pagehide",
                    clearOwnerState
                );
            }
        };

        return;
    }

    if (
        popupRoot.classList.contains("ContextMenuPopup") ||
        popupRoot.classList.contains("MillenniumWindow_ContextMenu")
    ) {
        let closeTimer = null;

        const cancelClose = () => {
            clearTimeout(closeTimer);
            closeTimer = null;
        };

        const queueClose = () => {
            cancelClose();

            closeTimer = setTimeout(() => {
                closeTimer = null;
                window.SteamClient?.Window?.Close?.();
            }, 200);
        };

        const handleNotificationPointerMove = event => {
            if (
                isPointInsideNotification(
                    event.clientX,
                    event.clientY
                )
            ) {
                cancelClose();
            } else {
                queueClose();
            }
        };

        if (isNotificationsPopup) {
            document.addEventListener(
                "pointermove",
                handleNotificationPointerMove,
                true
            );
        } else {
            popupRoot.addEventListener(
                "pointerenter",
                cancelClose
            );
        }

        popupRoot.addEventListener(
            "pointerleave",
            queueClose
        );

        globalThis[instanceKey] = {
            stop: () => {
                cancelClose();

                document.removeEventListener(
                    "pointermove",
                    handleNotificationPointerMove,
                    true
                );

                popupRoot.removeEventListener(
                    "pointerenter",
                    cancelClose
                );

                popupRoot.removeEventListener(
                    "pointerleave",
                    queueClose
                );
            }
        };

        return;
    }

    let hoverTimer = null;
    let activeResetTimer = null;
    const topbarChannel = createTopbarChannel();
    const openedTopbarMenus = new Map();

    const getTopbarMenu = control => {
        if (control.matches(":is(.NotificationsButton,.NrXJnE7n0oc-)")) return "notifications";
        if (control.matches(":is(.AccountMenu,.VqBHOVNze5M-,.oKtxLvvf5PA-)")) return "profile";
        return null;
    };

    const pointInOpeningBounds = (state, x, y) => {
        const { bounds } = state;
        return x >= bounds.left && x < bounds.right &&
            y >= bounds.top && y < bounds.bottom;
    };

    const handleTopbarMove = event => {
        for (const [menu, state] of openedTopbarMenus) {
            if (event.screenX === state.x && event.screenY === state.y) continue;

            state.x = event.screenX;
            state.y = event.screenY;

            const inside = state.control.contains(event.target) ||
                pointInOpeningBounds(state, state.x, state.y);
            if (inside === state.inside) continue;

            state.inside = inside;
            if (!inside) state.opened = false;
            topbarChannel?.postMessage({
                menu,
                action: inside ? "entered-button" : "left-button"
            });
        }
    };

    const handlePopupMessage = ({ data }) => {
        if (data?.action !== "popup-entered") return;

        const state = openedTopbarMenus.get(data.menu);
        if (!state || pointInOpeningBounds(state, data.x, data.y)) return;

        state.opened = false;
        state.inside = false;
    };

    topbarChannel?.addEventListener("message", handlePopupMessage);

    const hoverDelay = 0;

    const accountMenuDelay = 280;

    const notificationsButtonDelay = 500;

    const selector =
        ":is(.RootMenuBar,.wea-05Lcymo-,.VDQJuFEEWG0-) > :is(.RootMenuButton,.ytSNyYnMij4-), " +
        ":is(.NotificationsButton,.NrXJnE7n0oc-), :is(.AccountMenu,.VqBHOVNze5M-,.oKtxLvvf5PA-)";

    const getHoverControl = target => {
        const control = target.closest?.(selector);
        if (!control) return null;

        if (
            control.matches(
                ":is(.NotificationsButton,.NrXJnE7n0oc-), :is(.AccountMenu,.VqBHOVNze5M-,.oKtxLvvf5PA-)"
            )
        ) {
            return control;
        }

        const buttons = [
            ...control.parentElement.children
        ].filter(element =>
            element.matches(":is(.RootMenuButton,.ytSNyYnMij4-)")
        );

        return buttons.indexOf(control) < 5
            ? control
            : null;
    };

    const getOpeningDelay = control => {
        if (control.matches(":is(.NotificationsButton,.NrXJnE7n0oc-)")) {
            return notificationsButtonDelay;
        }

        if (control.matches(":is(.AccountMenu,.VqBHOVNze5M-,.oKtxLvvf5PA-)")) {
            return accountMenuDelay;
        }

        return hoverDelay;
    };

    const movedInsideControl = (control, event) =>
        event.relatedTarget instanceof Node &&
        control.contains(event.relatedTarget);

    const handlePointerOver = event => {
        const control = getHoverControl(event.target);

        if (
            !control ||
            movedInsideControl(control, event)
        ) {
            return;
        }

        clearTimeout(hoverTimer);
        clearTimeout(activeResetTimer);

        hoverTimer = setTimeout(() => {
            hoverTimer = null;

            if (
                control.matches(":hover") &&
                globalThis[activeControlKey] !== control
            ) {
                const menu = getTopbarMenu(control);

                if (menu) {
                    if (openedTopbarMenus.get(menu)?.opened) return;

                    const rect = control.getBoundingClientRect();
                    const offsetX = event.screenX - event.clientX;
                    const offsetY = event.screenY - event.clientY;
                    openedTopbarMenus.set(menu, {
                        control,
                        opened: true,
                        inside: true,
                        x: event.screenX,
                        y: event.screenY,
                        bounds: {
                            left: rect.left + offsetX,
                            right: rect.right + offsetX,
                            top: rect.top + offsetY,
                            bottom: rect.bottom + offsetY
                        }
                    });
                }

                globalThis[activeControlKey] = control;
                control.click();
            }
        }, getOpeningDelay(control));
    };

    const handlePointerOut = event => {
        const control = getHoverControl(event.target);

        if (
            !control ||
            movedInsideControl(control, event)
        ) {
            return;
        }

        clearTimeout(hoverTimer);
        clearTimeout(activeResetTimer);
        hoverTimer = null;

        activeResetTimer = setTimeout(() => {
            activeResetTimer = null;

            if (
                globalThis[activeControlKey] === control
            ) {
                globalThis[activeControlKey] = null;
            }
        }, control.matches(":is(.AccountMenu,.VqBHOVNze5M-,.oKtxLvvf5PA-)") ? 600 : 350);
    };

    const blockMousePress = event => {
        const control = getHoverControl(event.target);

        if (
            !control ||
            (
                event.type === "pointerdown" &&
                event.pointerType !== "mouse"
            )
        ) {
            return;
        }

        event.preventDefault();
        event.stopImmediatePropagation();
    };

    const blockMouseClick = event => {
        if (
            !getHoverControl(event.target) ||
            event.detail === 0
        ) {
            return;
        }

        event.preventDefault();
        event.stopImmediatePropagation();
    };

    document.addEventListener("pointermove", handleTopbarMove, true);

    document.addEventListener(
        "pointerover",
        handlePointerOver
    );

    document.addEventListener(
        "pointerout",
        handlePointerOut
    );

    document.addEventListener(
        "pointerdown",
        blockMousePress,
        true
    );

    document.addEventListener(
        "mousedown",
        blockMousePress,
        true
    );

    document.addEventListener(
        "click",
        blockMouseClick,
        true
    );

    globalThis[instanceKey] = {
        stop: () => {
            clearTimeout(hoverTimer);
            clearTimeout(activeResetTimer);
            globalThis[activeControlKey] = null;
            document.removeEventListener("pointermove", handleTopbarMove, true);
            topbarChannel?.close();

            document.removeEventListener(
                "pointerover",
                handlePointerOver
            );

            document.removeEventListener(
                "pointerout",
                handlePointerOut
            );

            document.removeEventListener(
                "pointerdown",
                blockMousePress,
                true
            );

            document.removeEventListener(
                "mousedown",
                blockMousePress,
                true
            );

            document.removeEventListener(
                "click",
                blockMouseClick,
                true
            );
        }
    };
})();

/* Fin d’option : ouvre les menus au survol et désactive le clic. */

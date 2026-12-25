(() => {
    "use strict";

    const INSTANCE_KEY = "__minimalDarkSidebarContextMenu";
    const SIDEBAR_SELECTOR = ".uht8-6ZJUF0-";
    const MENU_SELECTOR =
        ".visible.ready .contextMenuItem[role=\"menuitem\"]";
    const STATE_CLASS = "sidebar-context-menu";

    globalThis[INSTANCE_KEY]?.stop?.();

    let sidebarMenuActive = false;
    let menuWasVisible = false;

    const setState = open => {
        document.body.classList.toggle(STATE_CLASS, open);
    };

    const onContextMenu = event => {
        const insideSidebar = event.composedPath().some(
            element =>
                element instanceof Element &&
                element.matches(SIDEBAR_SELECTOR)
        );

        sidebarMenuActive = insideSidebar;
        menuWasVisible = false;

        setState(insideSidebar);
    };

    const observer = new MutationObserver(() => {
        if (!sidebarMenuActive) return;

        const menuVisible =
            !!document.querySelector(MENU_SELECTOR);

        if (menuVisible) {
            menuWasVisible = true;
        } else if (menuWasVisible) {
            sidebarMenuActive = false;
            menuWasVisible = false;
            setState(false);
        }
    });

    observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ["class"]
    });

    document.addEventListener("contextmenu", onContextMenu, true);

    globalThis[INSTANCE_KEY] = {
        stop() {
            observer.disconnect();

            document.removeEventListener(
                "contextmenu",
                onContextMenu,
                true
            );

            document.body.classList.remove(STATE_CLASS);
            delete globalThis[INSTANCE_KEY];
        }
    };

    console.info("[Minimal Dark] Sidebar-Kontextmenü-Erkennung aktiv.");
})();

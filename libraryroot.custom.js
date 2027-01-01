/*
 * Injection de la prévisualisation des options dans
 * les paramètres de Millennium de Minimal.
 */
import('./elements/options_preview.js')
    .catch(error => console.error('[Minimal Dark] Preview import:', error));

/*
 * Corrige les dimensions des fenêtres natives utilisées par
 * les menus et sous-menus de Steam.
 */
(() => {
    "use strict";

    const start = () => {
        const isLinux =
            navigator.userAgent.includes("Linux");

        let windowsDpiMode = isLinux ? "css" : null;
        let dpiProbePending = false;
        let dpiProbeAttempts = 0;
        const maximumDpiProbeAttempts = 2;

        let queued = false;

        const getDpiScale = () => {
            if (isLinux || windowsDpiMode === "css") {
                return 1;
            }

            return window.devicePixelRatio || 1;
        };

        const looksDoubleScaled = (
            observedSize,
            targetSize,
            dpiScale
        ) => {
            const tolerance = Math.max(
                4,
                targetSize * 0.03
            );

            if (observedSize <= targetSize + tolerance) {
                return false;
            }

            const distanceFromCssSize =
                Math.abs(observedSize - targetSize);

            const distanceFromScaledSize =
                Math.abs(
                    observedSize - (targetSize * dpiScale)
                );

            return (
                distanceFromScaledSize + tolerance <
                distanceFromCssSize
            );
        };

        const looksCorrectlyScaled = (
            observedSize,
            targetSize
        ) => {
            const tolerance = Math.max(
                4,
                targetSize * 0.03
            );

            return (
                Math.abs(observedSize - targetSize) <=
                tolerance
            );
        };

        const resizeMenu = () => {
            queued = false;

            if (dpiProbePending) {
                return;
            }

            const items = [
                ...document.querySelectorAll(":is(.contextMenuItem,.O19fZ13-A5w-,._76JQCA2LSJ0-)")
            ];

            if (!items.length) return;

            const visibleLibraryMenus = [
                ...document.querySelectorAll(
                    ":is(.LibraryContextMenu,.fXk6dtUE8Qc-).visible"
                )
            ];

            if (visibleLibraryMenus.length > 1) {
                return;
            }

            let requiredWidth = 0;
            let requiredHeight = 0;

            for (const item of items) {
                const rect = item.getBoundingClientRect();

                requiredWidth = Math.max(
                    requiredWidth,
                    rect.left + item.scrollWidth
                );

                requiredHeight = Math.max(
                    requiredHeight,
                    rect.bottom
                );
            }

            const menu = document.querySelector(
                ":is(.contextMenuContents,.OFr-eEHnljA-,.n2n5yuvfD-s-)"
            );

            if (menu) {
                const rect = menu.getBoundingClientRect();

                requiredWidth = Math.max(
                    requiredWidth,
                    rect.left + menu.scrollWidth
                );

                requiredHeight = Math.max(
                    requiredHeight,
                    rect.top + menu.scrollHeight
                );
            }

            /*
             * Windows / autres : conserve la marge historique de 2 px.
             * Linux : aucune marge supplémentaire.
             */
            const safetyMargin = isLinux ? 0 : 2;

            requiredWidth = Math.ceil(
                requiredWidth + safetyMargin
            );

            requiredHeight = Math.ceil(
                requiredHeight + safetyMargin
            );

            const maximumResizableMenuHeight =
                (screen.availHeight || window.innerHeight) * 0.8;

            const hasOversizedMenu = visibleLibraryMenus.some(
                menuElement =>
                    menuElement.getBoundingClientRect().height >
                    maximumResizableMenuHeight
            );

            const targetWidth = Math.max(
                window.innerWidth,
                requiredWidth
            );

            const targetHeight = hasOversizedMenu
                ? window.innerHeight
                : Math.max(
                    window.innerHeight,
                    requiredHeight
                );

            if (
                targetWidth === window.innerWidth &&
                targetHeight === window.innerHeight
            ) {
                return;
            }

            const previousWidth = window.innerWidth;
            const previousHeight = window.innerHeight;

            /*
             * Linux : facteur 1.
             * Windows : devicePixelRatio tant qu'aucun double scaling
             * n'a été détecté.
             */
            const dpiScale = getDpiScale();

            window.SteamClient?.Window?.ResizeTo?.(
                Math.ceil(targetWidth * dpiScale),
                Math.ceil(targetHeight * dpiScale),
                true
            );

            /*
             * Windows > 100 % :
             * vérifie si Steam a déjà appliqué le DPI.
             * Si la taille observée ressemble à target * DPR,
             * repasse automatiquement à un facteur 1.
             */
            if (
                !isLinux &&
                windowsDpiMode === null &&
                dpiScale > 1 &&
                dpiProbeAttempts < maximumDpiProbeAttempts
            ) {
                const widthWasResized =
                    targetWidth > previousWidth + 1;

                const heightWasResized =
                    targetHeight > previousHeight + 1;

                if (widthWasResized || heightWasResized) {
                    dpiProbePending = true;
                    dpiProbeAttempts += 1;

                    requestAnimationFrame(() => {
                        requestAnimationFrame(() => {
                            setTimeout(() => {
                                const observedWidth =
                                    window.innerWidth;

                                const observedHeight =
                                    window.innerHeight;

                                const widthLooksDoubleScaled =
                                    widthWasResized &&
                                    looksDoubleScaled(
                                        observedWidth,
                                        targetWidth,
                                        dpiScale
                                    );

                                const heightLooksDoubleScaled =
                                    heightWasResized &&
                                    looksDoubleScaled(
                                        observedHeight,
                                        targetHeight,
                                        dpiScale
                                    );

                                if (
                                    widthLooksDoubleScaled ||
                                    heightLooksDoubleScaled
                                ) {
                                    windowsDpiMode = "css";

                                    window.SteamClient?.Window?.ResizeTo?.(
                                        Math.ceil(targetWidth),
                                        Math.ceil(targetHeight),
                                        true
                                    );
                                } else {
                                    const widthLooksCorrect =
                                        !widthWasResized ||
                                        looksCorrectlyScaled(
                                            observedWidth,
                                            targetWidth
                                        );

                                    const heightLooksCorrect =
                                        !heightWasResized ||
                                        looksCorrectlyScaled(
                                            observedHeight,
                                            targetHeight
                                        );

                                    if (
                                        widthLooksCorrect &&
                                        heightLooksCorrect
                                    ) {
                                        windowsDpiMode = "dpr";
                                    } else if (
                                        dpiProbeAttempts >=
                                        maximumDpiProbeAttempts
                                    ) {
                                        windowsDpiMode = "dpr";
                                    }
                                }

                                dpiProbePending = false;
                                queueResize();
                            }, 50);
                        });
                    });
                }
            }
        };

        const queueResize = () => {
            if (queued) return;

            queued = true;

            requestAnimationFrame(() => {
                requestAnimationFrame(resizeMenu);
            });
        };

        new MutationObserver(queueResize).observe(
            document.documentElement,
            {
                childList: true,
                subtree: true,
                attributes: true
            }
        );

        [0, 50, 150, 300, 600, 1000].forEach(delay => {
            setTimeout(queueResize, delay);
        });
    };

    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            start,
            { once: true }
        );
    } else {
        start();
    }
})();

/*
 * Fin de correction des dimensions des fenêtres natives utilisées par
 * les menus et sous-menus de Steam.
 */

/*
 * Correction "à quoi on joue ?" pour la taille de la bibliothèque "petite" uniquement.
 */
(() => {
    const STYLE_ID = "md-submessage-marquee-style";

    function getSubMessage() {
        return document.querySelector(
            ":is(.PlayNextSuggestions,.IshZxlCqRzI-) :is(.RecentGameFooter,.tl3IX5nnQlU-) :is(.PortraitMessage,.UezQQmp7WEg-):is(.SubMessage,.fm-HkOElLLc-,.ZZkmNwpwp2o-)"
        );
    }

    function isSmallMode() {
        return !!document.querySelector(".LibraryDisplaySizeSmall");
    }

    function restoreSubMessage() {
        const sub = getSubMessage();
        if (!sub || !sub.dataset.mdOriginalText) return;

        sub.textContent = sub.dataset.mdOriginalText;
        delete sub.dataset.mdOriginalText;
    }

    function enableSmallMarquee() {
        const footer = document.querySelector(
            ".LibraryDisplaySizeSmall :is(.PlayNextSuggestions,.IshZxlCqRzI-) :is(.RecentGameFooter,.tl3IX5nnQlU-)"
        );

        if (!footer) return;

        const steamMarquee = footer.querySelector(":is(.Marquee,.a9zkRcjxt5c-)");
        const steamContent = steamMarquee?.querySelector(":is(.Content,.hb8I9nrUVgQ-,.d2EnQhrLBGU-,.TwCeEUEw3bU-,.OlUflhAbxv4-,._5TOP1rhjK9g-,.IHFgWI28RyQ-,.TnxZW77DWnQ-,.NEo8X8QqZw4-,.a1l1nhz8GFU-,.yqOJBWCE-es-,.ZhujcVkN24g-,.HBoQhL-6o2c-,.TNVPWMxhRBU-,.mD402PM9LNI-,.-K9zwTpW3Rs-,.WlX0BwO2rYs-,.fB5YR-MLIdY-,.WKgRiS6f9K0-,.vh0iw1lL5CY-,._8wLjaxcCiKw-,.K2RCdxL7znE-,.DWq1gCb5dGw-,.NUhUIrA3kZQ-,.T-dHAYRCQio-,.T1MyykVzIpg-,.my-wZxftrYo-)");
        const sub = footer.querySelector(":is(.PortraitMessage,.UezQQmp7WEg-):is(.SubMessage,.fm-HkOElLLc-,.ZZkmNwpwp2o-):is(.Short,._7xp63RS5D18-,.Hws2Ycy-bdo-)");

        if (!sub || !steamMarquee || !steamContent) return;
        if (sub.querySelector(".md-submessage-marquee")) return;

        const text = sub.textContent.trim();

        sub.dataset.mdOriginalText = text;
        sub.textContent = "";

        const viewport = document.createElement("div");
        viewport.className = "md-submessage-marquee";

        const track = document.createElement("div");
        track.className = "md-submessage-marquee-track";

        const text1 = document.createElement("span");
        const text2 = document.createElement("span");

        text1.textContent = text;
        text2.textContent = text;

        track.append(text1, text2);
        viewport.appendChild(track);
        sub.appendChild(viewport);

        const steamDuration =
            parseFloat(
                getComputedStyle(steamMarquee)
                    .getPropertyValue("--duration")
            ) || 6;

        const steamTextWidth =
            steamContent.getBoundingClientRect().width;

        const gap = 48;
        const speed = (steamTextWidth + gap) / steamDuration;

        const textWidth = text1.getBoundingClientRect().width;
        const distance = textWidth + gap;
        const duration = distance / speed;

		track.animate(
			[
				{
					transform: "translateX(0)"
				},
				{
					transform: `translateX(-${distance}px)`
				}
			],
			{
				duration: duration * 1000,
				easing: "linear",
				iterations: Infinity,
				delay: 2000
			}
		);
    }

    function update() {
        if (isSmallMode()) {
            enableSmallMarquee();
        } else {
            restoreSubMessage();
        }
    }

    let style = document.getElementById(STYLE_ID);

    if (!style) {
        style = document.createElement("style");
        style.id = STYLE_ID;
        document.head.appendChild(style);
    }

    style.textContent = `
        .LibraryDisplaySizeSmall :is(.PlayNextSuggestions,.IshZxlCqRzI-)
        :is(.RecentGameFooter,.tl3IX5nnQlU-) > :is(.PortraitMessage,.UezQQmp7WEg-) {
            width: calc(100% - 7px) !important;
        }

        .LibraryDisplaySizeSmall :is(.PlayNextSuggestions,.IshZxlCqRzI-)
        :is(.RecentGameFooter,.tl3IX5nnQlU-) :is(.PortraitMessage,.UezQQmp7WEg-):is(.SubMessage,.fm-HkOElLLc-,.ZZkmNwpwp2o-):is(.Short,._7xp63RS5D18-,.Hws2Ycy-bdo-) {
            width: 213px !important;
            white-space: nowrap !important;
            overflow: hidden !important;
        }

        .LibraryDisplaySizeSmall .md-submessage-marquee {
            width: 100%;
            overflow: hidden;
            white-space: nowrap;
            -webkit-mask-image: linear-gradient(
                to right,
                transparent 0,
                black 24px,
                black calc(100% - 24px),
                transparent 100%
            );
        }

		.LibraryDisplaySizeSmall .md-submessage-marquee-track {
			display: flex;
			width: max-content;
			gap: 48px;
		}

        .LibraryDisplaySizeSmall .md-submessage-marquee-track span {
            flex: none;
            white-space: nowrap;
        }
    `;

    clearInterval(window.__mdPlayNextSmallMarquee);

    window.__mdPlayNextSmallMarquee = setInterval(update, 250);

    update();
})();
/*
 * Fin correction "à quoi on joue ?" pour la taille de la bibliothèque "petite"
 */

/* Étend le clic à toute la surface des onglets de la topbar. */
(() => {
    "use strict";

    if (globalThis.__minimalDarkTopbarFullClick) return;
    globalThis.__minimalDarkTopbarFullClick = true;

    document.addEventListener("click", event => {
        if (
            !event.isTrusted ||
            event.button !== 0 ||
            event.detail === 0 ||
            !(event.target instanceof Element)
        ) return;

        const tab = event.target.closest("._9i6wly5eFP8-");
        if (!tab || event.target.closest("._7Ncqx72nJZs-")) return;

        const link = tab.querySelector("._7Ncqx72nJZs-");
        if (!link) return;

        event.preventDefault();
        event.stopImmediatePropagation();
        link.click();
    }, true);
})();

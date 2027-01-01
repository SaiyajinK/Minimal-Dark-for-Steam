(() => {
    let style = document.getElementById("md-default-bottom-scale-test");

    if (!style) {
        style = document.createElement("style");
        style.id = "md-default-bottom-scale-test";
        document.head.appendChild(style);
    }

    function defaultBottomY(width) {
        return Math.round(
            -27 * (width / 154)
        );
    }

    function update() {
		const covers = document.querySelectorAll("._8yMpZzQWXLQ-:is(.Portrait,.KxRLo1Q-z9o-,.rAPr2sikM5g-,.l7lg4qCRHE8-,._5hi3ZOoSHCI-)");

		const cover = Array.from(covers).reduce((largest, current) => {
			return !largest || current.offsetWidth > largest.offsetWidth
				? current
				: largest;
		}, null);
        if (!cover) return;

        const width = cover.offsetWidth;
        const y = defaultBottomY(width);

        style.textContent = `
            .etfNssUOoWY- {
                transform: translate(-2px, ${y}px) !important;
            }

            .etfNssUOoWY-._31wTtQjCH2ZSKgMiMZLhAM {
                transform: translate(-2px, ${y}px) !important;
            }
        `;

        console.log(
            `[Minimal Dark] width: ${width}px | defaultBottomY: ${y}px`
        );
    }

    clearInterval(window.__mdDefaultBottomScaleTest);
    window.__mdDefaultBottomScaleTest = setInterval(update, 250);

    update();
})();

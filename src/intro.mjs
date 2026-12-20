const intro = element("tv-intro");
let introTimer;
const reducedIntroMotion = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;

function stopIntro() {
  clearTimeout(introTimer);
  intro.classList.remove("tv-intro-leaving");
  if (intro.open) intro.close();
}

function startIntro() {
  if (intro.open || typeof intro.showModal !== "function") return;
  intro.classList.remove("tv-intro-leaving");
  intro.showModal();
  introTimer = setTimeout(() => {
    if (!intro.open) return;
    if (reducedIntroMotion()) {
      stopIntro();
    } else {
      intro.classList.add("tv-intro-leaving");
      introTimer = setTimeout(stopIntro, 240);
    }
  }, reducedIntroMotion() ? 1200 : 4600);
}
element("tv-intro-skip").addEventListener("click", stopIntro);
intro.addEventListener("cancel", event => {
  event.preventDefault();
  stopIntro();
});
element("tv-intro-replay").addEventListener("click", startIntro);

// An explicit section link and the reduced-motion preference bypass the automatic welcome.
if (!globalThis.location?.hash && !reducedIntroMotion()) startIntro();

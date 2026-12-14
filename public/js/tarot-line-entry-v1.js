// Guests go straight to the current tabletop; preserve the LINE handoff for a signed-in TROY player.
const troyTabletopLink = document.querySelector("[data-troy-tabletop]");
if (troyTabletopLink) {
  let bridgeEnabled = false;
  troyTabletopLink.addEventListener("click", (event) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const user = window.__firebaseAuth?.currentUser;
    if (!bridgeEnabled || !user || user.isAnonymous || !window.myLineProfile?.userId) return;
    event.preventDefault();
    window.location.assign("/api/tarot/start");
  });
  fetch("/api/tarot/availability", { cache: "no-store", redirect: "error" })
    .then(response => response.ok ? response.json() : null)
    .then(result => { bridgeEnabled = result?.enabled === true; })
    .catch(() => {});
}

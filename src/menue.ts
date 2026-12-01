export function bindMenu(menu: HTMLDetailsElement, restart: () => void, cancelAim: () => void) {
  const events = new AbortController();
  const options = { signal: events.signal };
  const trigger = menu.querySelector("summary")!;
  function close() {
    menu.open = false;
    trigger.focus();
  }
  menu.addEventListener(
    "toggle",
    () => {
      if (menu.open) cancelAim();
    },
    options,
  );
  menu.querySelector("#restart")!.addEventListener(
    "click",
    () => {
      restart();
      close();
    },
    options,
  );
  document.addEventListener(
    "pointerdown",
    (event) => {
      if (event.target instanceof Node && !menu.contains(event.target)) menu.open = false;
    },
    options,
  );
  document.addEventListener(
    "keydown",
    (event) => {
      if (menu.open && event.key === "Escape") close();
    },
    options,
  );
  menu.addEventListener(
    "focusout",
    (event) => {
      if (event.relatedTarget instanceof Node && !menu.contains(event.relatedTarget)) menu.open = false;
    },
    options,
  );
  return () => events.abort();
}

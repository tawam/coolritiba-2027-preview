document.documentElement.classList.add("faq-interativo");

function bindActivation(control, activate) {
  control.addEventListener("click", activate);
  control.addEventListener("keydown", event => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    activate();
  });
}

for (const accordion of document.querySelectorAll(".eael-adv-accordion")) {
  const items = [...accordion.querySelectorAll(".eael-accordion-header")].map(header => ({
    header,
    panel: document.getElementById(header.getAttribute("aria-controls"))
  }));

  function setOpen({ header, panel }, open) {
    header.setAttribute("aria-expanded", String(open));
    header.classList.toggle("active", open);
    panel.classList.toggle("active", open);
    panel.classList.toggle("show-this", open);
    panel.hidden = !open;
  }

  for (const item of items) {
    item.header.setAttribute("role", "button");
    setOpen(item, false);
    bindActivation(item.header, () => {
      const opening = item.panel.hidden;
      for (const other of items) setOpen(other, opening && other === item);
    });
  }
}

for (const toggle of document.querySelectorAll(".elementor-menu-toggle")) {
  const dropdown = toggle.nextElementSibling;
  const links = [...dropdown.querySelectorAll("a")];
  dropdown.id = "faq-menu-movel";
  toggle.setAttribute("aria-controls", dropdown.id);

  function setMenu(open) {
    toggle.classList.toggle("elementor-active", open);
    toggle.setAttribute("aria-expanded", String(open));
    dropdown.setAttribute("aria-hidden", String(!open));
    for (const link of links) link.tabIndex = open ? 0 : -1;
  }

  bindActivation(toggle, () => setMenu(toggle.getAttribute("aria-expanded") === "false"));
  toggle.parentElement.addEventListener("keydown", event => {
    if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true") {
      setMenu(false);
      toggle.focus();
    }
  });
}

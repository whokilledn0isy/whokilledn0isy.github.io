// Small scripts used on every page

// Open and close the menu on phones
const toggle = document.querySelector(".nav-toggle");
const links = document.querySelector(".nav-links");

if (toggle && links) {
  toggle.addEventListener("click", () => {
    const isOpen = links.classList.toggle("open");
    toggle.setAttribute("aria-expanded", isOpen);
  });
}

// Keep the year in the footer up to date
document.querySelectorAll(".year").forEach((el) => {
  el.textContent = new Date().getFullYear();
});

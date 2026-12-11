// Scripts used on every page

// Theme switch. The saved theme is applied early by a small script in the page head.
const themeButton = document.querySelector(".theme-toggle");

if (themeButton) {
  themeButton.addEventListener("click", () => {
    const root = document.documentElement;
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    localStorage.setItem("theme", next);

    // Browser bar color on phones follows the theme
    const bar = document.querySelector('meta[name="theme-color"]');
    if (bar) bar.setAttribute("content", next === "light" ? "#f8f6fc" : "#07060a");

    // Short spin as the sun turns into the moon or back
    themeButton.classList.remove("spin");
    void themeButton.offsetWidth; // restart the animation
    themeButton.classList.add("spin");
  });
}

// Menu button on phones
const menuButton = document.querySelector(".nav-toggle");
const navLinks = document.querySelector(".nav-links");

function setMenu(open) {
  navLinks.classList.toggle("open", open);
  menuButton.setAttribute("aria-expanded", open);
  menuButton.setAttribute("aria-label", open ? "Close menu" : "Open menu");
}

if (menuButton && navLinks) {
  menuButton.addEventListener("click", () => setMenu(!navLinks.classList.contains("open")));

  // Close it with Esc, a tap outside or after picking a page
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && navLinks.classList.contains("open")) {
      setMenu(false);
      menuButton.focus();
    }
  });
  document.addEventListener("click", (e) => {
    if (navLinks.classList.contains("open") && !e.target.closest(".nav")) setMenu(false);
  });
  navLinks.addEventListener("click", (e) => {
    if (e.target.closest("a")) setMenu(false);
  });
}

// Nav bar gets a background after you scroll a little
const header = document.querySelector(".site-header");

function updateHeader() {
  header.classList.toggle("scrolled", window.scrollY > 50);
}

// Blocks fade in when they come into view
const revealObserver = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("active");
        revealObserver.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.1, rootMargin: "0px 0px -50px 0px" }
);

document.querySelectorAll(".reveal").forEach((el) => revealObserver.observe(el));

// Cards move a little in opposite directions while you scroll
const calmMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const parallaxUp = document.querySelectorAll(".parallax-up");
const parallaxDown = document.querySelectorAll(".parallax-down");
const heroContent = document.querySelector(".hero-content");

function updateParallax() {
  if (calmMotion) return;
  const y = window.scrollY;

  parallaxUp.forEach((el) => (el.style.transform = `translateY(${y * -0.05}px)`));
  parallaxDown.forEach((el) => (el.style.transform = `translateY(${y * 0.05}px)`));

  if (heroContent && y < 1000) {
    heroContent.style.transform = `translateY(${y * 0.4}px)`;
    heroContent.style.opacity = Math.max(0, 1 - y / 600);
  }
}

window.addEventListener("scroll", () => {
  updateHeader();
  updateParallax();
});
updateHeader();

// Live clock in the hero. It shows the time in Baku, where I study.
const clock = document.querySelector(".clock");

function updateClock() {
  const options = { hour: "numeric", minute: "2-digit" };
  try {
    clock.textContent = new Date().toLocaleTimeString("en-US", { ...options, timeZone: "Asia/Baku" });
  } catch (err) {
    clock.textContent = new Date().toLocaleTimeString("en-US", options);
  }
}

if (clock) {
  updateClock();
  setInterval(updateClock, 30000);
}

// Current year in the footer
document.querySelectorAll(".year").forEach((el) => {
  el.textContent = new Date().getFullYear();
});

// Headings appear letter by letter. Each letter fades in, slides up and loses its blur.
// Screen readers still read the whole heading through aria-label.

(function () {
  const headings = document.querySelectorAll(".blur-in");
  if (!headings.length) return;

  const STEP = 0.035; // seconds between letters

  headings.forEach((heading) => {
    heading.setAttribute("aria-label", heading.textContent.replace(/\s+/g, " ").trim());
    let index = 0;

    // Walk through the heading and wrap every letter, keeping tags like <em> and <br>
    function split(node) {
      Array.from(node.childNodes).forEach((child) => {
        if (child.nodeType === Node.TEXT_NODE) {
          const parts = child.textContent.split(/(\s+)/);
          const frag = document.createDocumentFragment();
          parts.forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) {
              frag.appendChild(document.createTextNode(" "));
              return;
            }
            // Keep each word together so it never breaks in the middle
            const word = document.createElement("span");
            word.className = "word";
            word.setAttribute("aria-hidden", "true");
            Array.from(part).forEach((letter) => {
              const span = document.createElement("span");
              span.className = "char";
              span.textContent = letter;
              span.style.transitionDelay = (index++ * STEP).toFixed(3) + "s";
              word.appendChild(span);
            });
            frag.appendChild(word);
          });
          child.replaceWith(frag);
        } else if (child.nodeType === Node.ELEMENT_NODE && child.tagName !== "BR") {
          split(child);
        }
      });
    }

    split(heading);
  });

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.2 }
  );

  headings.forEach((heading) => observer.observe(heading));
})();

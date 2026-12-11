// Console on the About page. Each block above it (Background, Education, Skills,
// Activities) becomes a command, so the text lives in one place, the HTML.
// Press a command and it types its answer. "play" opens the secret game.

(function () {
  const section = document.querySelector("[data-console]");
  const blocks = document.querySelectorAll(".about-block");
  if (!section || !blocks.length) return;

  const screen = section.querySelector(".terminal-screen");
  const bar = section.querySelector(".terminal-cmds");
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const CHAR_MS = 14;

  // Read the commands from the blocks on the page
  const commands = {};
  blocks.forEach((block) => {
    const title = block.querySelector("h2");
    if (!title) return;
    const name = title.textContent.trim().toLowerCase();
    const items = block.querySelectorAll("li");
    const lines = items.length
      ? Array.from(items, (li) => "• " + li.textContent.trim())
      : Array.from(block.querySelectorAll("p"), (p) => p.textContent.trim());
    commands[name] = () => print(lines);
  });

  const names = Object.keys(commands);
  commands.help = () => print(["Commands: " + names.concat("play", "clear").join(", ")]);
  commands.play = () => {
    addLine("Starting N0isy run...");
    if (window.playN0isyRun) setTimeout(window.playN0isyRun, 400);
  };
  commands.clear = () => {
    screen.textContent = "";
  };

  // ---------- Typing ----------

  let typing = null; // the answer that is typing right now

  function addLine(text, className) {
    const line = document.createElement("p");
    line.className = "t-line" + (className ? " " + className : "");
    line.textContent = text;
    screen.appendChild(line);
    screen.scrollTop = screen.scrollHeight;
    return line;
  }

  // Finish the current answer at once, so a new command never mixes with it
  function finishTyping() {
    if (!typing) return;
    clearInterval(typing.timer);
    typing.rest.forEach((text) => addLine(text));
    if (typing.line) typing.line.textContent = typing.full;
    typing = null;
  }

  function print(lines) {
    return new Promise((done) => {
      if (calm) {
        lines.forEach((text) => addLine(text));
        done();
        return;
      }
      typing = { rest: lines.slice(), line: null, full: "", timer: null };
      let char = 0;
      typing.timer = setInterval(() => {
        if (!typing.line) {
          if (!typing.rest.length) {
            clearInterval(typing.timer);
            typing = null;
            done();
            return;
          }
          typing.full = typing.rest.shift();
          typing.line = addLine("");
          char = 0;
        }
        char += 2;
        typing.line.textContent = typing.full.slice(0, char);
        screen.scrollTop = screen.scrollHeight;
        if (char >= typing.full.length) typing.line = null;
      }, CHAR_MS);
    });
  }

  function run(name) {
    finishTyping();
    if (name !== "clear") addLine("> " + name, "t-cmd-line");
    commands[name]();
  }

  // ---------- Buttons ----------

  names.concat("help", "play", "clear").forEach((name) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "t-cmd";
    button.textContent = name;
    button.addEventListener("click", () => run(name));
    bar.appendChild(button);
  });

  section.hidden = false;

  // Say hello the first time the console comes into view
  const hello = new IntersectionObserver((entries) => {
    if (!entries[0].isIntersecting) return;
    hello.disconnect();
    run("help");
  }, { threshold: 0.4 });
  hello.observe(screen);
})();

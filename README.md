# Personal Website

This is my personal portfolio website for SITE 1101 Principles of Information Systems.
It is a static site made with HTML, CSS and JavaScript and it is hosted on GitHub Pages.

Live site https://whokilledn0isy.github.io

## Pages

| Page | File | What is on it |
| --- | --- | --- |
| Home | `index.html` | A short intro and links to About and Projects |
| About | `about.html` | Background, education, skills and activities, and a console that prints them as commands |
| Projects | `projects.html` | Two courses. Principles of Information Systems with Logic Gates, Hour of AI, Robotics and this website, and Public Speaking |
| Not found | `404.html` | GitHub Pages shows it for any wrong address. The mascot runs in place |

Every page has the same navigation bar, a skip link for keyboard users, a GitHub icon that links to this repository, a dark and light theme switch, and a footer.

## Design

The site uses a dark look with a deep purple accent. The light theme uses a lighter shade of the same purple.
Your choice of theme is saved in the browser with `localStorage`, so it stays the same on every page and the next visit.
The home page has a soft purple liquid background that follows your mouse. About and Projects have a slow moving purple gradient instead. On Projects a roadmap line connects the projects and draws itself as you scroll. Headings appear letter by letter with a blur. Blocks fade in as you scroll, the cards move a little with the page, and the home page shows the time in Baku.

## Folder structure

```
.
├── index.html       Home page
├── about.html       About page
├── projects.html    Projects page
├── 404.html         Page for wrong addresses
├── css
│   └── style.css    All styles for the site
├── js
│   ├── main.js        Theme switch, menu, scroll effects and clock
│   ├── velaris.js     WebGL moving gradient behind the hero on About and Projects
│   ├── liquid.js      Liquid background on the home page
│   ├── pixel-logo.js  Footer logo that types itself with a blinking cursor
│   ├── roadmap.js     Roadmap line on Projects that draws as you scroll
│   ├── blur-text.js   Letter by letter heading animation
│   ├── pixel-text.js  Pixelate reveal for text under headings
│   ├── terminal.js    Console on About, reads its commands from the About blocks
│   └── game.js        Secret mini game
├── images           Logo, mascot, project images, link preview and noise texture
└── README.md
```

## How to run it locally

1. Clone the repository with `git clone https://github.com/whokilledn0isy/whokilledn0isy.github.io.git`
2. Open the folder in VS Code
3. Open `index.html` in a browser, or use the Live Server extension

## How to update the site

Text lives in the HTML files. Edit it there.
The About console reads the About blocks, so a new block there becomes a new command by itself.
To change a project image, put a new file in `images` with the same name, for example `images/project4.jpg`.

After a change, save it to GitHub with

```
git add .
git commit -m "Describe what you changed"
git push
```

GitHub Pages updates the live site a minute or two after the push.

## Secret

Click the mascot in the top left corner 5 times quickly, or press Play N0isy run on the Projects page, or press play in the About console. The whole site turns into big pixels,
then N0isy run opens in an old style desktop window with the moving purple gradient behind it.
Run with the arrow keys or A and D, jump with Space, W or Up, and close it with Esc.
On a phone there are touch buttons under the game.

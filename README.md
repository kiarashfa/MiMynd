<p>
  <a href="https://kiarashfa.github.io/MiMynd/">
    <img src="public/og-image.jpg" alt="MiMynd: Seven minutes a day." width="100%">
  </a>
</p>

<div align="center">

[![Live site](https://img.shields.io/badge/Live_site-kiarashfa.github.io%2FMiMynd-c3de6e?style=for-the-badge)](https://kiarashfa.github.io/MiMynd/) [![Donate with PayPal](https://img.shields.io/badge/Donate_on_PayPal-00457C?style=for-the-badge&logo=paypal&logoColor=white)](https://www.paypal.com/donate/?hosted_button_id=S3BD5XFBMMWSJ) [![Buy Me a Coffee](https://img.shields.io/badge/Buy_Me_a_Coffee-FFDD00?style=for-the-badge&logo=buymeacoffee&logoColor=black)](https://www.buymeacoffee.com/kiarashfa)

![Website status](https://img.shields.io/website?url=https%3A%2F%2Fkiarashfa.github.io%2FMiMynd%2F&label=website&style=flat) ![Deployment](https://img.shields.io/github/deployments/kiarashfa/MiMynd/github-pages?style=flat) ![Last commit](https://img.shields.io/github/last-commit/kiarashfa/MiMynd?style=flat) ![Commit activity](https://img.shields.io/github/commit-activity/y/kiarashfa/MiMynd?style=flat) ![Created](https://img.shields.io/github/created-at/kiarashfa/MiMynd?style=flat) ![Stars](https://img.shields.io/github/stars/kiarashfa/MiMynd?style=flat)

</div>

**MiMynd** is a web app for a short daily practice: a few minutes of simple math, reading aloud, and games for memory and attention. It builds on the idea from Prof. Ryuta Kawashima's workbook that simple tasks done quickly and often are what count, and it compares every result only with the user's own earlier results.

Each day brings a short plan: Speed Math, one Brain Gym game for memory or attention, and a passage to read aloud from a well-known book, with a two-minute version for busy days. Speed Math, Mini Sudoku, Number Pattern, Make the Target, Trail Making and Read Aloud also come on paper, as sheets to print with their answers. Those who want to can switch on advanced options and set up an exercise by hand for a practice round that never touches their records. Exercises have quiet sound effects in five themes, made in the browser and easy to mute. A daily puzzle is the same for everyone on a given day. Every five sessions, a brief self-check adds to a personal trend, and a Progress page shows a Brain Profile, personal bests, medals, badges and a gentle weekly streak, always measured against the user's own start. Results stay in the browser, with a saved copy to download or optional cloud save to the user's own Google Drive or Dropbox. The app is in English and in Persian: the Persian pages run from right to left and bring their own words, names, Iranian actors and passages from Persian prose, on screen and on paper. It installs on a phone or a computer and works offline.

Under the hood, it is a static Astro site in TypeScript with Svelte for the exercise screens, styled with Tailwind CSS and served from GitHub Pages. Every page is built once for each language from the same source, and a language brings its texts and fonts only to its own pages. Exercise and puzzle logic is plain TypeScript with seeded random numbers, so every sheet and daily puzzle can be rebuilt from its seed. Results and settings go into an append-only event log in the browser's IndexedDB, and the saved copy is that log as one JSON file. A service worker makes the app work offline. Every build runs type checks and Playwright tests in Chrome and in WebKit, the engine of Safari, including accessibility checks with axe in light and dark mode.

## License and credits

The code is released under the [KFA Source-Available License 1.0](LICENSE). It is **source-available, not open source**: you can read it, fork it and run it privately, but deploying it, modifying it and commercial use need written permission.

Third-party software, data and media are credited in [THIRD_PARTY.md](THIRD_PARTY.md).

> [!NOTE]
> This is an independent project inspired by Prof. Ryuta Kawashima's workbook _Train Your Brain: 60 Days to a Better Brain_. It is not affiliated with or endorsed by him. MiMynd is a wellness habit app, not a medical device and not medical advice. This product uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.

---

© 2026 Kiarash Farajzadehahary.

Made with ❤️ for everyone who likes to keep their mind in practice.

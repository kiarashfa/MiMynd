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

The home page holds today's plan: Speed Math, then a passage to read aloud, with a quick two-minute version for busy days and a row that marks the practice days of the week. Speed Math offers worksheets or flashcards with an on-screen keypad, medals, personal bests and a mix that adapts to recent results. Read Aloud measures words per minute on short, medium or long passages, or on any text the user pastes in. Every five sessions, a four-minute self-check (counting, color words and word recall from the book) adds to a personal trend, never compared with anyone else. A Progress page draws a Brain Profile of speed, calculation, reading, recall and attention against the user's own start (set at 100), with trends, personal bests, medals, badges and a gentle streak that counts weeks with three practice days rather than single days. A You page holds a local profile with a name and a picture (an uploaded photo cut to a small circle, two letters, or a mark), the badges, settings (theme, high contrast, text size, motion, pace, input, first day of the week, vacations) and the user's data: a saved copy can be downloaded and restored on any device, by adding to or replacing what is there, and optional cloud save keeps that copy in the user's own Google Drive or Dropbox and merges it across devices. An About page explains where the idea comes from and what the app is not. It installs as an app on a phone or a computer and works offline.

Under the hood, it is a static Astro site in TypeScript with Svelte for the exercise screens, styled with Tailwind CSS and served from GitHub Pages. Exercise logic is plain TypeScript with seeded random numbers, so every sheet can be rebuilt from its seed. A service worker caches every page for offline use, a Content Security Policy limits the pages to this site plus the two cloud services, and practice results, settings and the profile go into an append-only event log in the browser's IndexedDB; the saved copy is that log as one JSON file, and restoring merges by event id, so nothing is ever counted twice. Every build runs type checks of the Astro and Svelte code, a formatting check and Playwright tests in Chrome, including accessibility checks with axe in light and dark mode.

## License and credits

The code is released under the [KFA Source-Available License 1.0](LICENSE). It is **source-available, not open source**: you can read it, fork it and run it privately, but deploying it, modifying it and commercial use need written permission.

Third-party software, data and media are credited in [THIRD_PARTY.md](THIRD_PARTY.md).

> [!NOTE]
> This is an independent project inspired by Prof. Ryuta Kawashima's workbook _Train Your Brain: 60 Days to a Better Brain_. It is not affiliated with or endorsed by him. MiMynd is a wellness habit app, not a medical device and not medical advice. This product uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.

---

© 2026 Kiarash Farajzadehahary.

Made with ❤️ for everyone who likes to keep their mind in practice.

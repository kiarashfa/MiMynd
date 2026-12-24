import type { AboutText } from './about.ts';

export default {
  wellness: {
    title: 'A wellness habit, not medical advice',
    body: `
      <p>
        MiMynd is a wellness habit app for adults 18 and over. It is not a medical device and not
        medical advice. Results compare you only with your own earlier results, never with other
        people or with norms. If you have real concerns about your memory, talk to a doctor.
      </p>`,
  },
  idea: {
    title: 'Where the idea comes from',
    body: `
      <p>
        MiMynd is inspired by the research and workbook
        <cite>Train Your Brain: 60 Days to a Better Brain</cite> by Prof. Ryuta Kawashima of Tohoku
        University. It is an independent project and is not affiliated with or endorsed by him.
      </p>
      <p>
        The book describes how solving simple arithmetic quickly and reading aloud engage wide areas
        of the brain, especially the prefrontal cortex, while hard calculations engage it far less.
        It suggests a few minutes of practice every day, ideally at the same time.
      </p>
      <p>
        In the book, the author reports two of his own findings: schoolchildren who did a two-minute
        calculation warm-up recalled more words afterward (8.3 to 9.8 words on average), and in a
        small study of 12 people with Alzheimer-type dementia, daily calculation with reading aloud
        and writing was followed by a slower decline. These are the author's reports. Whether brain
        training brings broad benefits is still debated among researchers.
      </p>`,
  },
  privacy: {
    title: 'Privacy',
    body: `
      <p>
        MiMynd has no server and no accounts. Everything you practice here, with your settings, name
        and picture, stays in this browser unless you download it or turn on cloud save.
      </p>
      <p>
        <strong>Analytics.</strong> If you accept analytics in the cookie bar, Google Analytics
        counts visits to this site: the page, which part of the world you visit from and your browser
        type. It never receives your results, settings, name or picture, and if you decline it is not
        loaded at all. One answer covers every project on kiarashfa.github.io. You can change it at
        any time:
        <button type="button" class="text-link cursor-pointer" data-consent-open>Cookie settings</button>.
      </p>`,
    cloud: `
      <h3 id="cloud-save">Cloud save</h3>
      <p>
        Cloud save is optional. If you connect Google Drive or Dropbox, MiMynd keeps one file in a
        private app folder of your own account, straight from your browser and never through a server
        of ours. It sees nothing else there, and you can disconnect at any time. Use of information
        received from Google APIs follows the
        <a class="text-link" href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>,
        including the Limited Use requirements.
      </p>`,
    pictures: (famous) => `
      <h3>Pictures and photos</h3>
      <p>
        The pictures in Picture Recall load from three sister sites on this same website: Xefy
        (food), eXir (drinks) and Markey (cars). A small set is kept in MiMynd for use without a
        connection.${
          famous
            ? ' The photos of famous faces in Name and Face load from the image server of TMDB (image.tmdb.org) only when you play that mode. Like any website, that server sees the internet address of your device; nothing about you or your results is sent.'
            : ''
        }
      </p>`,
    contact: `
      <h3>Contact</h3>
      <p>
        Questions about privacy? Open an issue on
        <a class="text-link" href="https://github.com/kiarashfa/MiMynd/issues">GitHub</a> or write to
        <a class="text-link" href="mailto:kiarashfa@gmail.com">kiarashfa@gmail.com</a>.
      </p>`,
  },
  credits: {
    title: 'Credits',
    body: `
      <p>
        Picture Recall uses pictures from the sister sites Xefy, eXir and Markey, each linked to its
        credit after a round.
      </p>`,
    more: `
      <p>
        Full credits for software, fonts and media are in
        <a class="text-link" href="https://github.com/kiarashfa/MiMynd/blob/main/THIRD_PARTY.md">THIRD_PARTY.md</a>.
      </p>`,
  },
} satisfies AboutText;

# Third-party material

MiMynd includes or relies on the third-party material listed here. Each item stays under its own license, and the KFA Source-Available License does not apply to it.

## Required notices

This website uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.

## Software

| Name | Used for | License |
| --- | --- | --- |
| [@astrojs/mdx](https://docs.astro.build/en/guides/integrations-guide/mdx/) | Long-form pages written in Markdown | MIT |
| [@astrojs/sitemap](https://docs.astro.build/en/guides/integrations-guide/sitemap/) | Writes the sitemap of the site | MIT |
| [@astrojs/svelte](https://docs.astro.build/en/guides/integrations-guide/svelte/) | Support for interactive Svelte components | MIT |
| [@tailwindcss/vite](https://tailwindcss.com) | Builds the stylesheet with Tailwind CSS | MIT |
| [astro](https://astro.build) | Site framework and static build | MIT |
| [svelte](https://svelte.dev) | Interactive components | MIT |
| [tailwindcss](https://tailwindcss.com) | Styles and layout | MIT |

## Fonts

| Font | License | Source |
| --- | --- | --- |
| Nunito Sans | OFL-1.1 | Self-hosted through [Fontsource](https://fontsource.org/fonts/nunito-sans) (`@fontsource-variable/nunito-sans`); also used, as `scripts/brand/fonts/`, to draw the social banner |
| Estedad | OFL-1.1 | Self-hosted through [Fontsource](https://fontsource.org/fonts/estedad) (`@fontsource-variable/estedad`); Persian text |
| Lalezar | OFL-1.1 | Self-hosted through [Fontsource](https://fontsource.org/fonts/lalezar) (`@fontsource/lalezar`); the name in Persian |

## Data and services

| Name | Used for | Terms |
| --- | --- | --- |
| Google Identity Services and Google Drive API | Optional cloud save of the visitor's own data to the visitor's own Google Drive (app data folder only) | [Google API Services User Data Policy](https://developers.google.com/terms/api-services-user-data-policy) |
| Google Analytics 4 | Counts visits (page, rough region, browser type) only after the visitor accepts analytics in the cookie bar; nothing loads before that | [Google Analytics Terms of Service](https://marketingplatform.google.com/about/analytics/terms/us/) |
| Dropbox API | Optional cloud save of the visitor's own data to the visitor's own Dropbox (the app's own folder) | Dropbox's own terms for its API and accounts |
| [TMDB](https://www.themoviedb.org) (The Movie Database) | The list of well-known actors in `src/content/people/tmdb.json` (names, TMDB ids, photo paths), built by `scripts/tmdb/curate.mjs`, and the Iranian actors in `src/content/people/fa.json` (TMDB ids and photo paths, refreshed by `scripts/tmdb/persian.mjs`); their photos load from TMDB's image server when the famous faces mode of Name and Face is played. The lists are refreshed at least every six months and are not used once they are older. Photos belong to their rights holders. | [TMDB API Terms of Use](https://www.themoviedb.org/api-terms-of-use); non-commercial use with attribution |
| [Wikidata](https://www.wikidata.org) | Persian names of the actors in `src/content/people/fa.json`, with corrections | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |

## Media

### Read Aloud passages

#### English

The 210 passages in `src/content/passages/en.ts` are excerpts from books in the public domain in the United States. Each excerpt is copied word for word from the edition listed below and cut only at sentence ends; the app shows the book, author, year and chapter with every passage. Whether a book is in the public domain can differ outside the United States.

| Book | Author | First published | Edition used | Passages |
| --- | --- | --- | --- | --- |
| Alice's Adventures in Wonderland | Lewis Carroll | 1865 | [Project Gutenberg eBook #11](https://www.gutenberg.org/ebooks/11) | 5 |
| Through the Looking-Glass | Lewis Carroll | 1871 | [Project Gutenberg eBook #12](https://www.gutenberg.org/ebooks/12) | 5 |
| Peter Pan (Peter and Wendy) | J. M. Barrie | 1911 | [Project Gutenberg eBook #16](https://www.gutenberg.org/ebooks/16) | 3 |
| The Time Machine | H. G. Wells | 1895 | [Project Gutenberg eBook #35](https://www.gutenberg.org/ebooks/35) | 4 |
| Anne of Green Gables | L. M. Montgomery | 1908 | [Project Gutenberg eBook #45](https://www.gutenberg.org/ebooks/45) | 5 |
| A Christmas Carol | Charles Dickens | 1843 | [Project Gutenberg eBook #46](https://www.gutenberg.org/ebooks/46) | 5 |
| Anne of Avonlea | L. M. Montgomery | 1909 | [Project Gutenberg eBook #47](https://www.gutenberg.org/ebooks/47) | 5 |
| The Wonderful Wizard of Oz | L. Frank Baum | 1900 | [Project Gutenberg eBook #55](https://www.gutenberg.org/ebooks/55) | 6 |
| The Adventures of Tom Sawyer | Mark Twain | 1876 | [Project Gutenberg eBook #74](https://www.gutenberg.org/ebooks/74) | 5 |
| Around the World in Eighty Days | Jules Verne, translated by George M. Towle | 1873 | [Project Gutenberg eBook #103](https://www.gutenberg.org/ebooks/103) | 5 |
| Persuasion | Jane Austen | 1817 | [Project Gutenberg eBook #105](https://www.gutenberg.org/ebooks/105) | 3 |
| The Secret Garden | Frances Hodgson Burnett | 1911 | [Project Gutenberg eBook #113](https://www.gutenberg.org/ebooks/113) | 4 |
| Treasure Island | Robert Louis Stevenson | 1883 | [Project Gutenberg eBook #120](https://www.gutenberg.org/ebooks/120) | 4 |
| A Little Princess | Frances Hodgson Burnett | 1905 | [Project Gutenberg eBook #146](https://www.gutenberg.org/ebooks/146) | 4 |
| Emma | Jane Austen | 1815 | [Project Gutenberg eBook #158](https://www.gutenberg.org/ebooks/158) | 6 |
| Sense and Sensibility | Jane Austen | 1811 | [Project Gutenberg eBook #161](https://www.gutenberg.org/ebooks/161) | 4 |
| Twenty Thousand Leagues under the Sea | Jules Verne, translator not stated in the edition used | Not stated in the edition used | [Project Gutenberg eBook #164](https://www.gutenberg.org/ebooks/164) | 3 |
| Walden | Henry David Thoreau | 1854 | [Project Gutenberg eBook #205](https://www.gutenberg.org/ebooks/205) | 8 |
| The Call of the Wild | Jack London | 1903 | [Project Gutenberg eBook #215](https://www.gutenberg.org/ebooks/215) | 3 |
| Life on the Mississippi | Mark Twain | 1883 | [Project Gutenberg eBook #245](https://www.gutenberg.org/ebooks/245) | 6 |
| Black Beauty | Anna Sewell | 1877 | [Project Gutenberg eBook #271](https://www.gutenberg.org/ebooks/271) | 5 |
| The Wind in the Willows | Kenneth Grahame | 1908 | [Project Gutenberg eBook #289](https://www.gutenberg.org/ebooks/289) | 5 |
| Three Men in a Boat | Jerome K. Jerome | 1889 | [Project Gutenberg eBook #308](https://www.gutenberg.org/ebooks/308) | 4 |
| Cranford | Elizabeth Gaskell | 1853 | [Project Gutenberg eBook #394](https://www.gutenberg.org/ebooks/394) | 5 |
| Little Women | Louisa May Alcott | 1868 | [Project Gutenberg eBook #514](https://www.gutenberg.org/ebooks/514) | 4 |
| Robinson Crusoe | Daniel Defoe | 1719 | [Project Gutenberg eBook #521](https://www.gutenberg.org/ebooks/521) | 4 |
| Travels with a Donkey in the Cévennes | Robert Louis Stevenson | 1879 | [Project Gutenberg eBook #535](https://www.gutenberg.org/ebooks/535) | 5 |
| David Copperfield | Charles Dickens | 1850 | [Project Gutenberg eBook #766](https://www.gutenberg.org/ebooks/766) | 5 |
| Gulliver's Travels | Jonathan Swift | 1726 | [Project Gutenberg eBook #829](https://www.gutenberg.org/ebooks/829) | 5 |
| Jane Eyre | Charlotte Brontë | 1847 | [Project Gutenberg eBook #1260](https://www.gutenberg.org/ebooks/1260) | 5 |
| Pride and Prejudice | Jane Austen | 1813 | [Project Gutenberg eBook #1342](https://www.gutenberg.org/ebooks/1342) | 6 |
| Great Expectations | Charles Dickens | 1861 | [Project Gutenberg eBook #1400](https://www.gutenberg.org/ebooks/1400) | 5 |
| Heidi | Johanna Spyri, translated by Marian Edwardes (given as Marion Edwards in the edition used) | Not stated in the edition used | [Project Gutenberg eBook #1448](https://www.gutenberg.org/ebooks/1448) | 5 |
| Pollyanna | Eleanor H. Porter | 1913 | [Project Gutenberg eBook #1450](https://www.gutenberg.org/ebooks/1450) | 4 |
| Andersen's Fairy Tales | Hans Christian Andersen, translator not stated in the edition used | Not stated in the edition used | [Project Gutenberg eBook #1597](https://www.gutenberg.org/ebooks/1597) | 3 |
| The Adventures of Sherlock Holmes | Arthur Conan Doyle | 1892 | [Project Gutenberg eBook #1661](https://www.gutenberg.org/ebooks/1661) | 5 |
| The Railway Children | E. Nesbit | 1906 | [Project Gutenberg eBook #1874](https://www.gutenberg.org/ebooks/1874) | 5 |
| Grimms' Fairy Tales | Jacob and Wilhelm Grimm, translated by Edgar Taylor and Marian Edwardes | Not stated in the edition used | [Project Gutenberg eBook #2591](https://www.gutenberg.org/ebooks/2591) | 4 |
| Moby-Dick | Herman Melville | 1851 | [Project Gutenberg eBook #2701](https://www.gutenberg.org/ebooks/2701) | 3 |
| The Hound of the Baskervilles | Arthur Conan Doyle | 1902 | [Project Gutenberg eBook #2852](https://www.gutenberg.org/ebooks/2852) | 4 |
| Aesop's Fables | Aesop, translated by V. S. Vernon Jones | 1912 (this translation) | [Project Gutenberg eBook #11339](https://www.gutenberg.org/ebooks/11339) | 6 |
| The Enchanted April | Elizabeth von Arnim | 1922 | [Project Gutenberg eBook #16389](https://www.gutenberg.org/ebooks/16389) | 6 |
| The Great Gatsby | F. Scott Fitzgerald | 1925 | [Project Gutenberg eBook #64317](https://www.gutenberg.org/ebooks/64317) | 4 |
| Winnie-the-Pooh | A. A. Milne | 1926 | [Project Gutenberg eBook #67098](https://www.gutenberg.org/ebooks/67098) | 5 |
| The House at Pooh Corner | A. A. Milne | 1928 | [Project Gutenberg eBook #73011](https://www.gutenberg.org/ebooks/73011) | 5 |

#### Persian

The 150 passages in `src/content/passages/fa.ts` are short excerpts from original Persian prose. Most of these books are still protected by copyright. Every excerpt remains the property of its author or their rights holders, is not covered by the license of MiMynd and may not be reused from here. The app names the book, its author and, where known, the year and chapter with every passage. The words are as printed; spacing and the spelling of the ezafe are made uniform. Longer excerpts (180 to 215 words) come only from authors who died before 1976. If you hold the rights to one of these texts and want it changed or removed, please open an issue in the repository.

| Book | Author | First published | Passages |
| --- | --- | --- | --- |
| آبنبات هل‌دار | مهرداد صدقی | Not certain | 5 |
| لبخند انار | هوشنگ مرادی کرمانی | 1378 (1999) | 7 |
| درخت انجیر معابد | احمد محمود | 1379 (2000) | 3 |
| دیدار بلوچ | محمود دولت‌آبادی | Not certain | 2 |
| بامداد خمار | فتانه حاج سید جوادی | 1374 (1995) | 5 |
| بار دیگر، شهری که دوست می‌داشتم | نادر ابراهیمی | 1345 (1966) | 3 |
| قصه‌های بهرنگ | صمد بهرنگی | Not certain | 13 |
| چهل نامه‌ی کوتاه به همسرم | نادر ابراهیمی | Not certain | 5 |
| چراغ‌ها را من خاموش می‌کنم | زویا پیرزاد | 1380 (2001) | 11 |
| چشم‌هایش | بزرگ علوی | 1331 (1952) | 3 |
| دایی‌جان ناپلئون | ایرج پزشکزاد | Not certain | 4 |
| خانه‌ی ادریسی‌ها | غزاله علیزاده | Not certain | 3 |
| جایی دیگر | گلی ترقی | 1379 (2000) | 6 |
| کلیدر | محمود دولت‌آبادی | 1357 (1978) | 6 |
| کی‌خسرو | آرش حجازی | Not certain | 3 |
| خسی در میقات | جلال آل‌احمد | 1345 (1966) | 3 |
| ماهی سیاه کوچولو | صمد بهرنگی | 1347 (1968) | 6 |
| قصه‌های مجید | هوشنگ مرادی کرمانی | 1358 (1979) | 10 |
| حتی وقتی می‌خندیم | فریبا وفی | 1378 (1999) | 5 |
| مدیر مدرسه | جلال آل‌احمد | 1337 (1958) | 8 |
| اتاق آبی | سهراب سپهری | 1369 (1990) | 5 |
| پنج داستان | جلال آل‌احمد | 1350 (1971) | 6 |
| از پرنده‌های مهاجر بپرس | سیمین دانشور | 1376 (1997) | 2 |
| سووشون | سیمین دانشور | 1348 (1969) | 7 |
| سه قطره خون | صادق هدایت | 1311 (1932) | 2 |
| شادکامان دره‌ی قره‌سو | علی‌محمد افغانی | 1345 (1966) | 3 |
| شلوارهای وصله‌دار | رسول پرویزی | 1336 (1957) | 4 |
| از مسافر تا تب‌خال | احمد محمود | 1371 (1992) | 2 |
| تاتار خندان | غلامحسین ساعدی | 1373 (1994) | 6 |
| رویای تبت | فریبا وفی | 1384 (2005) | 2 |

### Picture Recall

The pictures come from three sister sites by the same author on kiarashfa.github.io, which keep the credit (author, source, license and changes) of every picture in their own records. MiMynd does not repeat those credits: `src/content/pictures/pool.json` links each picture to the page that carries its credit, and the game shows those links after every round. When online, the game loads the pictures from the sister sites themselves; 60 of them are also copied into `public/images/recall/` for use without a connection, resized to 360 px wide and re-encoded as WebP, under the same license as the source picture.

| Source | Copies in this repository | Licenses of the copies | Where the credits are |
| --- | --- | --- | --- |
| [Xefy](https://kiarashfa.github.io/Xefy/) (food) | 20 in `public/images/recall/food/` | CC BY-SA 14, CC BY 4, CC0 2 | Xefy's [image credits page](https://kiarashfa.github.io/Xefy/attributions/) and its `src/data/image-credits.json` |
| [eXir](https://kiarashfa.github.io/eXir/) (drinks) | 20 in `public/images/recall/drinks/` | CC BY-SA 10, CC BY 6, CC0 4 | Each drink page on eXir and its `src/data/image-attributions.json` |
| [Markey](https://kiarashfa.github.io/Markey/) (cars) | 20 in `public/images/recall/cars/` | CC BY-SA 9, CC BY 6, public domain 5 | Each car page on Markey and its `profile-photos.json` |

### Name and Face

The faces of new people are drawn by MiMynd's own code (`src/engine/face-art.ts`) for each round. The photos of famous faces belong to their rights holders and load from TMDB (see Data and services).

### TMDB logo

`public/images/tmdb.svg` is TMDB's approved "Alt short (blue)" logo from its [logos and attribution page](https://www.themoviedb.org/about/logos-attribution), unchanged. It is a mark of TMDB, shown only to credit TMDB next to its photos and on the About page.

### Donation marks

The PayPal and Buy Me a Coffee marks (`src/assets/paypal.svg` and `src/assets/buy-me-a-coffee.svg`) appear on the About page to identify the donation links. They are the trademarks of their owners and are not covered by the KFA Source-Available License.

## License texts

<details>
<summary>MIT</summary>

Packages: @astrojs/mdx, @astrojs/sitemap, @astrojs/svelte, astro

```
MIT License

Copyright (c) 2021 Fred K. Schott

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

"""
This license applies to parts of the `packages/create-astro` and `packages/astro` subdirectories originating from the https://github.com/sveltejs/kit repository:

Copyright (c) 2020 [these people](https://github.com/sveltejs/kit/graphs/contributors)

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
"""

"""
This license applies to parts of the `packages/create-astro` and `packages/astro` subdirectories originating from the https://github.com/vitejs/vite repository:

MIT License

Copyright (c) 2019-present, Yuxi (Evan) You and Vite contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
"""
```

</details>

<details>
<summary>MIT</summary>

Packages: @tailwindcss/vite, tailwindcss

```
MIT License

Copyright (c) Tailwind Labs, Inc.

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

</details>

<details>
<summary>MIT</summary>

Packages: svelte

```
Copyright (c) 2016-2026 [Svelte Contributors](https://github.com/sveltejs/svelte/graphs/contributors)

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
```

</details>

<details>
<summary>SIL Open Font License 1.1</summary>

Packages: Nunito Sans (@fontsource-variable/nunito-sans), Estedad (@fontsource-variable/estedad), Lalezar (@fontsource/lalezar)

```
Copyright 2016 The Nunito Sans Project Authors (https://github.com/Fonthausen/NunitoSans) NunitoSans-Italic[YTLC,opsz,wdth,wght].ttf: Copyright 2016 The Nunito Sans Project Authors (https://github.com/Fonthausen/NunitoSans)
Copyright 2026 The Estedad Project Authors (https://github.com/aminabedi68/Estedad)
Copyright 2015 The Lalezar Project Authors (https://github.com/BornaIz/Lalezar)

This Font Software is licensed under the SIL Open Font License, Version 1.1.
This license is copied below, and is also available with a FAQ at:
http://scripts.sil.org/OFL


-----------------------------------------------------------
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
-----------------------------------------------------------

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded,
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting -- in part or in whole -- any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the corresponding
Copyright Holder. This restriction only applies to the primary font name as
presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to
remain under this license does not apply to any document created
using the Font Software.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.
```

</details>

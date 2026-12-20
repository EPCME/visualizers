# Extractables

**Extractables**, from EPCME (Extractable Patterns in Choral Music Education), shows every note of a MusicXML score as the text you've mapped it to. For example, every G might become "cheese".

It's a static, client-side-only app built with Svelte and Vite. The build is a folder of static files, and there's no server. Files you choose never leave your browser.

## Use it

1. Load a score: a `.musicxml`, `.xml` or compressed `.mxl` file, either by choosing a file or by pasting a URL.
2. Optionally, **select notes** on the engraved score (rendered by [Verovio](https://www.verovio.org/)) by clicking them or dragging a box. While a selection exists, only the selected notes are shown in the mapped view.
3. Build the mappings on the page. Each mapping drives one rendering, shown one below the other, all from the same selected notes:
   - **Extracted Melodic Pattern** (the *Melodic* tab) maps pitches.
   - **Extracted Rhythmic Pattern** (the *Rhythmic* tab) maps durations: `quarter`, `dotted half`, `eighth rest`, `rest`, `*`. A chord is one event.

   Building a mapping: one row per rule, each replacing a note with **text or a picture**. A picture can be uploaded or linked by URL. You can also start from a preset (foods, animal pictures, D-major solfège, Kodály rhythm syllables or beat counts, from `examples/`), load a mapping file, or edit the mapping as text. Each mapping is remembered in the browser, and **Download mapping** saves it as a file.
4. Set the options next to the mapping:
   - **Layout**: read the result by measure or as continuous text. You can also copy it as plain text.
   - **Split at pitches**: enter thresholds such as `C4, G5` to divide the mapped view into one section per pitch range ([lo, hi)).
   - **Split by voice**: offered when a part has more than one voice. Shows one section per staff and voice.
   - **Measures per line**: every section and part uses the same columns, so a given measure is in the same place in each. Columns are always wide enough for the widest measure's notes to sit on one line, so whole measures wrap rather than the notes inside them; a chosen count is a maximum. **Auto** fits as many as the width allows.
   - **Coalesce repeated notes**: 2+ adjacent notes of the same pitch in a voice are shown as one (in the rhythmic pattern, the same duration).

Preload files with `?score=<url>&map=<url>` (add `&rmap=<url>` for a rhythm mapping). The app needs CORS-friendly URLs, such as `raw.githubusercontent.com` or Gists.

## Mapping format

```
# comments start with # or //
C = cheese
G = grape
F# = falafel      // sharps/flats: #, b, ##, bb, ♯, ♭
G5 = gouda        // one octave only; beats the plain G rule
A = ![apple](https://example.com/apple.png)   // a picture; the [label] is optional
rest = (pause)
* = ?             // fallback for anything unmatched
```

JSON is accepted too: `{"G": "cheese", "A": {"image": "https://…/apple.png", "text": "apple"}}`.

Pictures uploaded in the editor are shrunk to at most 240px and embedded as `data:` URLs, so a downloaded mapping is self-contained.

Each note is matched from the most specific rule to the least: spelling plus octave (`F#4`), then spelling (`F#`), then the enharmonic equivalent (`Gb4`, `Gb`), then `*`. Notes that match nothing are shown by name and highlighted.

Rhythm mappings use durations as keys:

```
quarter = ta
dotted quarter = ta-i      // also "quarter." or "double dotted …"
eighth = ti                // also 8th, 1/8, quaver
quarter rest = (sh)        // one kind of rest
rest = (rest)              // every other rest
* = ?
```

A note matches its exact duration with dots, then the same duration without dots, then (for rests) `rest`, then `*`. With **Merge tied notes** on, a tied chain counts as its total length.

**Boxes.** A rhythm mapping with the line `style = boxes` (the *Boxes* presets) draws each measure as a row of squares, one per beat: the time signature's top number of them, each worth its bottom number. A beat with one note keeps its square whole and gets an ×. Shorter notes cut the square with a diagonal from lower left to upper right, and each half that still holds more than one note is cut again by a parallel line: once for eighths in 4/4, twice for sixteenths. Every cut splits the area in half. Each note gets an × sized to fit its piece, and rests and gaps leave their piece empty. Tied notes are one sound, and so are slurred ones (in stick notation the arc means the sound is held). The cuts still follow the written notes, but one × spans the pieces of a tie, or of a dotted note, within a beat. The part held into later beats gets a dash. A note or tie that starts on a beat and fills two or more beats gets one × across them, like a whole note in 4/4. Ties are always joined this way, whatever **Merge tied notes** is set to. With a selection, every measure holding a selected note is drawn whole. Any duration rules alongside `style = boxes` add their words under the boxes. A tie is matched by its total length, and a dashed line follows its word for as long as it is held. Or add `syllables = ta ka ti ki` (the *counting syllables* preset) to name each note by where it starts in its beat instead: one syllable per equal division of the beat, so `ta` on the beat, `ka` a quarter of the way through, `ti` halfway and `ki` three quarters of the way. Eighths read *ta ti* and four sixteenths *ta ka ti ki*. Rests, and notes that start between those points, fall back to the duration rules. Pickup bars are lined up with the last beats of the measure. Tuplets are approximated: past five cuts, a piece shows the note that starts in it.

See `public/examples/` for sample scores and mappings.

## Develop

```
npm install
npm run dev       # local dev server with hot reload
npm run build     # static site in dist/
npm run preview   # serve dist/ locally
```

Pushing to `main` builds the site and publishes `dist/` to GitHub Pages (`.github/workflows/deploy.yml`). The repository's Pages source must be set to *GitHub Actions*.

Files in `public/` are copied to the site as they are, at the same paths: the example scores and mappings (`examples/`), and the animal pictures that `examples/animals.txt` links to (`src/*.png`).

- `src/App.svelte`: the page, its state, loading, share links
- `src/components/`: the score panel, engraved score, mapping tabs, options, rendering cards, help
- `src/lib/musicxml.js`: MusicXML and `.mxl` parsing (DOMParser plus a tiny zip reader using `DecompressionStream`)
- `src/lib/mapping.js`: mapping-file parsing and pitch resolution
- `src/lib/rhythm.js`: duration keys and resolution
- `src/lib/boxes.js`: the boxes style of the rhythmic pattern (beat squares cut diagonally, × per note)
- `src/lib/kinds.js`: the renderings (melodic, rhythmic): their keys, presets and what each event shows. Add one here to get another rendering
- `src/lib/view.js`: selection filtering, pitch-range sections, coalescing
- `src/lib/render.js`: draws a rendering's mapped view and legend
- `src/lib/engrave.js`: Verovio engraving (CDN, pinned 6.3.0) and note selection
- `src/lib/editor.js`: on-page rule editor (rows ↔ mapping text)


## Acknowledgements

1. https://openclipart.org/detail/355536/rainbow-color-animated-heart
2. https://openclipart.org/detail/310847/turkey-turkey-outline
3. https://openclipart.org/detail/232703/thanksgiving-turkeyture
4. https://openclipart.org/detail/27563/little-penguin
5. https://openclipart.org/detail/17702/cartoon-bear
6. https://openclipart.org/detail/17637/cartoon-sheep
7. https://openclipart.org/detail/17595/cartoon-squirrel
8. https://openclipart.org/detail/17635/cartoon-elk
9. https://openclipart.org/detail/17683/cartoon-cat
10. https://openclipart.org/detail/17824/cartoon-goat
11. https://openclipart.org/detail/17676/cartoon-cow
12. https://openclipart.org/detail/17624/cartoon-gnu
13. https://openclipart.org/detail/17628/cartoon-giraffe
14. https://openclipart.org/detail/17575/cartoon-kangaroo
15. https://openclipart.org/detail/17566/cartoon-owl
16. https://openclipart.org/detail/17814/cartoon-beaver
17. https://openclipart.org/detail/17810/cartoon-elephant
18. https://openclipart.org/detail/17692/cartoon-dog
<!-- Mapping format and usage help. -->
<section id="help" class="help">
  <h2>Mapping file format</h2>
  <p>Each line gives a note and the text to show for it. Use <code>=</code>, <code>:</code> or a tab between them. Lines starting with <code>#</code> or <code>//</code> are comments.</p>
<pre># every G, in any octave
G = cheese
# a sharp or flat (♯ and ♭ work too)
F# = lime
Bb = blueberry
# one specific octave, which beats the plain rule
G5 = gouda
rest = ...
# a picture, by URL (the label in [ ] is optional; it shows on hover and in copied text)
A = ![apple](https://example.com/apple.png)
# anything not matched above
* = ?</pre>
  <p>Or as JSON: <code>&#123;"G": "cheese", "A": &#123;"image": "https://…/apple.png", "text": "apple"&#125;&#125;</code></p>
  <p>Pictures you upload in the rule editor are shrunk and stored inside the mapping itself (as <code>data:</code> URLs), so a downloaded mapping file carries its pictures with it. Your current mapping is also remembered in this browser between visits.</p>
  <p>Each note is matched from the most specific rule to the least: the exact spelling with its octave (<code>F#4</code>), the spelling alone (<code>F#</code>), the enharmonic equivalent (<code>Gb4</code>, then <code>Gb</code>), and finally <code>*</code>. A note that matches nothing shows its own name, highlighted.</p>
  <p>Loading from a URL only works when the server allows cross-origin requests (CORS). GitHub raw links (<code>raw.githubusercontent.com</code>) and Gists work. If a URL won't load, download the file and choose it instead.</p>
  <h2>Rhythm mapping format</h2>
  <p>The <b>Rhythmic</b> mapping works the same way, but its keys are durations, so the <i>Extracted Rhythmic Pattern</i> shows each note's length instead of its pitch. A chord is one rhythmic event and shows once.</p>
<pre># any quarter note
quarter = ta
# dotted notes (also: quarter. or "double dotted")
dotted quarter = ta-i
eighth = ti
16th = ri
# one kind of rest, or every rest
quarter rest = (sh)
rest = (rest)
* = ?</pre>
  <p>Durations: <code>breve</code>, <code>whole</code>, <code>half</code>, <code>quarter</code>, <code>eighth</code>, <code>16th</code>, <code>32nd</code>, <code>64th</code>. British names (<code>crotchet</code>, <code>quaver</code>…) and fractions (<code>1/4</code>, <code>1/8</code>) work too. A note is matched from its exact duration with dots (<code>dotted quarter</code>), to the same duration without dots (<code>quarter</code>), then, for rests, <code>rest</code>, and finally <code>*</code>. With <i>Merge tied notes</i> on, a tied chain counts as its total length (a half tied to a quarter is a <code>dotted half</code>). Triplets and other tuplets go by their written duration.</p>
  <p><b>Boxes:</b> add the line <code>style = boxes</code> (or pick a <i>Boxes</i> preset) and each measure is drawn as a row of squares, one per beat of the time signature. A beat with one note keeps its square whole and gets an &times;. Shorter notes cut it diagonally, lower left to upper right: once for eighths in 4/4, twice for sixteenths. Each note gets an &times; that fits its piece, a rest leaves its piece empty, and tied or slurred notes are one sound: one &times; spans the pieces of a tie (or a dotted note) in a beat, and the part held into later beats gets a dash. A note or tie filling two or more whole beats gets one &times; across them. With a selection, every measure holding a selected note is drawn whole. Other duration rules in the same mapping write their words under the boxes, with a dashed line while a note is held. Or add <code>syllables = ta ka ti ki</code> to name each note by where it starts in its beat: one syllable per equal division of the beat, so <i>ta</i> on the beat, <i>ka</i> a quarter of the way through, <i>ti</i> halfway and <i>ki</i> three quarters of the way.</p>
  <h2>Selecting, splitting and coalescing</h2>
  <p><b>Selection:</b> click notes on the engraved score to select them, or drag a box over several. While anything is selected, the mapped view shows only the selected notes. Clear the selection to see every note again. Hover a mapped note to see where it is in the score.</p>
  <p><b>Split at pitches:</b> enter one or more pitches with octaves, like <code>C4, G5</code>. The mapped view is then divided into one section per range (below C4; C4 up to but not including G5; G5 and above), and each section holds only the notes in its range. Middle C is C4.</p>
  <p><b>Coalesce repeated notes:</b> two or more notes of the same pitch in a row (in the same voice) are shown as one. For chords, the whole chord has to repeat. A rest between two notes breaks the run while rests are shown. In the rhythmic pattern, it is the duration that has to repeat.</p>
  <h2>Sharing</h2>
  <p><b>Copy share link</b> works when the score was loaded from a URL and the mappings use only text and picture <em>URLs</em>. Uploaded pictures are too big to fit in a link. A mapping built or edited on the page travels compressed inside the link, so nothing else needs hosting. Opening a shared link doesn't replace your own saved mapping unless you edit what you were sent.</p>
  <p>Hand-made links work too: <code>?score=&lt;url&gt;&amp;map=&lt;url&gt;</code>.</p>
</section>

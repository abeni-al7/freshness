---
name: Freshness
description: A chain-of-custody form for HTTP caching. Paste response headers and follow the copy, visit by visit, across browser, CDN and origin.
colors:
  ink: "#0e4a5c"
  ink-2: "#3f6875"
  ink-3: "#6b8a93"
  ink-tint: "#e3edf0"
  rule: "#0e4a5c"
  rule-2: "#c3d3d8"
  rule-3: "#e1e9eb"
  paper: "#ffffff"
  paper-2: "#f1f5f6"
  type: "#1b1b1b"
  copy-origin: "#ffffff"
  copy-cdn: "#fff2a3"
  copy-browser: "#ffd7e0"
  tape: "#d42a22"
  tape-ink: "#b01e17"
  tape-tint: "#fde4e2"
  sound: "#1d6b45"
typography:
  display:
    fontFamily: "Barlow Semi Condensed, Arial Narrow, sans-serif"
    fontSize: "clamp(1.75rem, 2.6vw, 2.375rem)"
    fontWeight: 700
    lineHeight: 1.05
    letterSpacing: "-0.01em"
  headline:
    fontFamily: "Barlow Semi Condensed, Arial Narrow, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Barlow Semi Condensed, Arial Narrow, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 700
    lineHeight: 1.3
  body:
    fontFamily: "Barlow Semi Condensed, Arial Narrow, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    fontFeature: "tnum"
  body-small:
    fontFamily: "Barlow Semi Condensed, Arial Narrow, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "Barlow Semi Condensed, Arial Narrow, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
  label-small:
    fontFamily: "Barlow Semi Condensed, Arial Narrow, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 700
    lineHeight: 1.35
  typed:
    fontFamily: "Courier Prime, Courier New, monospace"
    fontSize: "0.9375rem"
    fontWeight: 400
    lineHeight: 1.55
  typed-log:
    fontFamily: "Courier Prime, Courier New, monospace"
    fontSize: "0.875rem"
    fontWeight: 400
  typed-figure:
    fontFamily: "Courier Prime, Courier New, monospace"
    fontSize: "1.0625rem"
    fontWeight: 700
    lineHeight: 1.3
rounded:
  none: "0px"
spacing:
  s-1: "4px"
  s-2: "8px"
  s-3: "12px"
  s-4: "16px"
  s-5: "24px"
  s-6: "32px"
components:
  button:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.none}"
    padding: "0 16px"
    height: "40px"
  button-hover:
    backgroundColor: "{colors.ink-tint}"
  button-ink:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.none}"
    padding: "0 16px"
    height: "40px"
  button-ink-hover:
    backgroundColor: "#16627a"
  button-bar:
    backgroundColor: "transparent"
    textColor: "{colors.paper}"
    rounded: "{rounded.none}"
    padding: "0 16px"
    height: "40px"
  button-bar-hover:
    backgroundColor: "#155c70"
  button-disabled:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.ink-3}"
  input:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.type}"
    rounded: "{rounded.none}"
    padding: "8px 12px"
    height: "40px"
  input-headers:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.type}"
    typography: "{typography.typed}"
    padding: "8px 12px"
    height: "220px"
  top-bar:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    padding: "0 24px"
    height: "60px"
  box:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.none}"
    padding: "16px 24px 24px"
  box-title:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.ink}"
    typography: "{typography.title}"
    padding: "8px 24px"
  copy-browser:
    backgroundColor: "{colors.copy-browser}"
    textColor: "{colors.type}"
  copy-cdn:
    backgroundColor: "{colors.copy-cdn}"
    textColor: "{colors.type}"
  copy-origin:
    backgroundColor: "{colors.copy-origin}"
    textColor: "{colors.type}"
  verdict-broken:
    backgroundColor: "{colors.tape}"
    textColor: "{colors.paper}"
    typography: "{typography.display}"
    padding: "16px 24px"
  verdict-waste:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    typography: "{typography.display}"
    padding: "16px 24px"
  verdict-fine:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.sound}"
    typography: "{typography.display}"
    padding: "16px 24px"
  verdict-figure:
    textColor: "{colors.type}"
    typography: "{typography.typed-figure}"
    padding: "12px 16px"
  severity-broken:
    backgroundColor: "{colors.tape}"
    textColor: "{colors.paper}"
    typography: "{typography.label-small}"
    padding: "1px 8px"
  severity-waste:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    typography: "{typography.label-small}"
    padding: "1px 8px"
  severity-note:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink-2}"
    typography: "{typography.label-small}"
    padding: "1px 8px"
  tamper-tape:
    backgroundColor: "{colors.tape}"
    textColor: "{colors.paper}"
    typography: "{typography.label-small}"
    padding: "2px 8px"
  quote:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.type}"
    padding: "0 4px"
  segment-on:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    padding: "0 12px"
    height: "34px"
  event-band:
    backgroundColor: "{colors.paper-2}"
    textColor: "{colors.ink}"
    padding: "4px 8px"
  form-error:
    backgroundColor: "{colors.tape-tint}"
    textColor: "{colors.tape-ink}"
    padding: "8px 12px"
---

# Design System: Freshness

## Overview

**Creative North Star: "The Chain-of-Custody Form"**

Freshness is printed, not painted. The page is a carbonless multi-part custody form: white stock, every rule, label, box and button printed in one deep teal form ink, and every value the system or the user writes onto it typed in black typewriter monospace. A cached response is a copy handed from holder to holder, so the three holders wear the three carbon copy tints: the browser the pink copy, the CDN the canary copy, the origin the white top copy. When custody breaks (a visitor gets someone else's page, an old version after a deploy, an error page) a strip of red, diagonally hatched tamper tape is laid across the entry. Red does nothing else.

The density is that of a working form: ruled boxes with small printed captions, hairline dividers at one device pixel, square corners, no shadows, no gradients except the hatching on tape and the ruled lines of the headers field. Everything sits in boxes with a tinted title strip, the way a form section is headed. Before any headers are read the form is printed blank: the verdict says so, the readings and the custody log show their ruled rows with nothing typed in them.

The signature is the custody log, a numbered docket of visits read right to left as the copy travels from server to visitor, with handoff arrows whose stroke weight follows the bytes moved. Findings carry their own docket numbers (F1, F2) and cite the entries they come from.

**Key Characteristics:**
- One form ink (teal) for everything printed; black for everything typed.
- Three carbon tints that identify the holder, never decoration.
- Tamper-tape red reserved for broken custody.
- Square corners and 1px rules throughout; flat stock with no elevation.
- Barlow Semi Condensed for print, Courier Prime for typing.
- A blank form until there is something to type onto it.

## Colors

A cool single-ink form on white stock, with three carbon tints for the holders and one alarm color held in reserve.

### Primary
- **Form Ink** (ink): every printed thing. Box edges, box titles, field labels, button borders and text, the top bar ground, the outcome icons' context, deploy and outage event bands, the "B" visitor badge, the active segment and the focus ring. The structural rule color (rule) carries the same value and is used for box borders and the strong rule under table headings.
- **Faded Ink** (ink-2): secondary printed text. Notes under fields, counts in box titles, finding docket numbers, entry numbers, verdict figure captions, the "what changed" list.
- **Pale Ink** (ink-3): the faintest printed text. Placeholders, "Not asked" at the origin, behind-the-scenes handoff arrows, disabled button text, the scrollbar thumb.
- **Ink Wash** (ink-tint): the hover fill on paper buttons and menu items. Nothing at rest uses it.

### Secondary
- **Sound Green** (sound): custody intact. The "fine" verdict word and the better figure in the current versus suggested comparison. Used twice; keep it that rare.

### Tertiary
- **Tamper Tape** (tape): the tape strip under a broken entry's "Visitor got" cell, the 3px tape edges across a broken log row (4px on mobile slips), the broken verdict block, leak, stale and outage severity tags, and the border of a broken finding.
- **Tape Ink** (tape-ink): red text on white or tint. A broken entry's number and served version, a bad verdict figure, a failed holder cell, form error text.
- **Tape Wash** (tape-tint): the ground of a broken entry's number cell and of form error boxes.

### Neutral
- **Form Stock** (paper): the page and every box ground.
- **Shaded Stock** (paper-2): box title strips, the log head, inactive tabs, event bands, the suggested headers block, disabled buttons.
- **Typewriter Black** (type): body text and everything typed. Header values, log cells, verdict figures, quotes.
- **Interior Rule** (rule-2): dividers inside a box. Between findings, between log rows, between verdict figures, quiet button borders, quote chip borders.
- **Ledger Line** (rule-3): the ruled lines behind the response headers field, at the field's own line height.
- **Pink Copy** (copy-browser), **Canary Copy** (copy-cdn), **White Copy** (copy-origin): the carbon tints for browser, CDN and origin, on their reading boxes, their log column heads and their log cells.

### Named Rules
**The Tamper Tape Rule.** Red marks broken custody and failures that stop the user, nothing else. Deploy and outage event bands, a server that is "Down", headings and buttons stay in ink.

**The One Ink Rule.** Everything printed on the form is the teal ink or a fade of it. If it is not ink, it is typed (black), a carbon tint, or tape.

**The Carbon Copy Rule.** Pink is the browser, canary is the CDN, white is the origin, everywhere they appear. Canary has exactly one other job: the highlighter, on a finding lit from the log and on text selection.

## Typography

**Display Font:** Barlow Semi Condensed (with Arial Narrow, sans-serif), weights 400, 500, 600 and 700
**Body Font:** Barlow Semi Condensed
**Label/Mono Font:** Courier Prime (with Courier New, monospace), weights 400 and 700

**Character:** A narrow industrial grotesque prints the form; a typewriter face fills it in. The contrast between the two is the whole idea: anything you could imagine pre-printed on the paper is Barlow, anything a clerk would type into the boxes is Courier Prime. Tabular numerals are on for the whole page.

### Hierarchy
- **Display** (700, clamp 1.75rem to 2.375rem, 1.05): the verdict word only. Drops to 1.5rem on the blank form.
- **Headline** (700, 1.5rem, -0.01em): the wordmark in the top bar.
- **Title** (700, 1.0625rem, 1.3): box titles, finding titles, carbon copy heads (1rem).
- **Body** (400, 1rem, 1.5): default text. Finding and tab prose run at 0.9375rem with a 65 to 75ch measure.
- **Label** (600, 0.875rem to 0.9375rem): field labels, reading row labels, story controls, button text.
- **Small label** (700, 0.8125rem): severity tags, tamper tape text, visitor badges, slip row labels. Verdict figure captions use 500 at the same size. Handoff byte counts drop to 0.75rem.
- **Typed** (Courier Prime 400, 0.9375rem, 1.55): the headers field, URL field, suggested headers, quotes (0.875rem). The log and readings type at 0.875rem, holder cells at 0.8125rem; served versions, entry and finding numbers, and verdict figures (1.0625rem) type in 700.

### Named Rules
**The Printed and Typed Rule.** Barlow Semi Condensed for what the form prints (titles, labels, captions, buttons, tape text); Courier Prime in black for what is typed onto it (headers, values, times, versions, docket numbers, figures). Never swap them.

**The Sentence Case Rule.** Labels are printed in sentence case at their natural tracking. No uppercase tracked captions, no eyebrows over titles.

## Layout

A sticky ink top bar (60px) carries the wordmark, a one-line tagline, and Examples, Share and Explain on the right. Below it the form is a two-column grid capped at 1440px, with 24px padding and a 24px gap between columns and between boxes. At 1360px and up the columns split 9 to 15 (the response and readings on the left, verdict, custody log and findings on the right); from 1241px to 1359px they split 4 to 8 so the log keeps its room.

At 1240px and below the form is a single column in reading order: verdict, response, example note, custody log, findings, readings, suggested headers, share and explain tabs. At 820px and below the log table becomes a stack of slips, one per entry: number and time on top, what the visitor got, then one tinted line per holder with its handoff arrow at the right, the origin last. At 760px and below the top bar wraps with its three actions sharing the full width, the tagline hides, page padding and gaps drop to 16px, box padding tightens to 12px and 16px, and the verdict, readings and suggested headers stack.

Spacing runs on a 4px base (4, 8, 12, 16, 24, 32). Boxes use 16px top and 24px sides and bottom; title strips bleed to the box edges. Inside boxes 12px separates findings and copies, 8px pads table cells.

## Elevation & Depth

None. The form is flat stock: depth is conveyed by ruled boxes, the shaded title strip and the carbon tints, never by shadow. The only box-shadows in the build are inset bands that are printed marks, not depth: the tamper tape edges across a broken log row (3px, 4px on slips) and the 3px ink underline on the active tab. Focus is a 2px ink outline offset by 2px (paper on the ink bar); a log row lit from a finding gets a 2px inset ink outline.

### Named Rules
**The Flat Stock Rule.** Paper does not float. No drop or ambient shadows; a box is a 1px rule.

## Shapes

Square corners everywhere (0px), including buttons, fields, selects, tags, badges and menus. Structure is drawn with 1px rules in three strengths: full ink for box edges and the rule under a table head, interior rule for dividers within a box, ledger line for the headers field. The select chevron is two drawn triangles in ink, not an icon. Tamper tape is a red strip hatched at -45 degrees with a faint white band (16px on the tag, 36px on the broken verdict). Handoff arrows are drawn lines whose stroke weight follows the bytes moved (1px for a 304, rising to 5px for a large body), dashed when the transfer happened behind the scenes, and a dashed hairline when nothing moved. Visitor badges are 20px squares: A outlined in ink, B filled.

## Components

### Buttons
Printed boxes you press.
- **Shape:** square (0px), 1px ink border, 40px tall, 16px side padding, 600 weight.
- **Default:** paper ground, ink text; hover fills with ink wash.
- **Ink:** ink ground, paper text, for the one committing action in a panel (Copy link, Share, Explain); hover lifts to a lighter teal.
- **Quiet:** interior-rule border for secondary actions such as delete.
- **Bar:** transparent on the ink top bar with a pale teal border and paper text; focus ring turns paper.
- **Disabled:** shaded stock, pale ink text, interior-rule border.
- **Motion:** background change over 120ms on the shared ease (cubic-bezier 0.16, 1, 0.3, 1).

### Inputs / Fields
- **Style:** 1px ink border, square, paper ground, black text, 40px minimum, 8px by 12px padding. Labels are printed above in ink 600; notes below in faded ink.
- **Headers field:** typed in Courier Prime over ledger lines at its 1.55 line height, 220px tall, resizable vertically.
- **Select:** native appearance removed, drawn ink chevron.
- **Checkbox:** 18px native box tinted with ink.
- **Focus:** the global 2px ink outline.
- **Error:** a tape-tint box with a tape border and tape-ink text.

### Navigation
The ink top bar with the wordmark (a drawn form glyph and "Freshness" in 700) and bar buttons. Examples opens a menu: a square paper panel with an ink border, items divided by interior rules, each an ink title over a faded-ink line, hover in ink wash. Share and Explain sit in a tab box at the bottom of the form: full-width shaded tabs divided by ink rules, the active tab on paper with a 3px ink underline.

### Boxes
Every section is a ruled box: 1px ink border on paper, a shaded title strip with an ink bottom rule that bleeds to the edges, the title in ink 700 and an optional faded count beside it.

### Carbon copies (readings)
One box per holder in its carbon tint, ink border, title in ink with a faded note, then a two-column list of printed labels (ink 600) against typed answers (Courier Prime, black), divided by ink at 18%. Quoted header text sits in a paper chip with an interior-rule border.

### Verdict
A ruled box split 5 to 7. The left block holds the verdict word in display type: tape ground with hatching when custody broke, ink ground when requests are wasted, paper with sound-green text when fine, ink on paper when blank. The right is a 2 by 2 grid of ruled cells, each a small faded caption over a typed figure; a figure that counts breakage types in tape ink.

### Findings
A numbered list worst first. Each finding is an interior-ruled box (tape border when broken) with its docket number (F1, typed in faded ink), a severity tag (tape for leak, stale and outage; ink for waste; outlined faded ink for conflict and notes), a title, prose at 75ch, a "From" line quoting the header text as typed chips, a "Fix" line, and an underlined ink link to the log entries it cites. A finding lit from the log fills with canary over 400ms.

### Custody Log (signature)
The ruled docket of visits. Columns: number, when, visitor badge, what the visitor got, then browser (pink), a handoff leg, CDN (canary), a handoff leg, and the origin (white). Every cell is typed: an outcome icon paired with a short word ("Fresh copy", "304, kept", "Fetched", "Passed on"), the full sentence in its title. Idle cells fade. Deploy and outage events are shaded bands across the table, printed in ink. A broken entry carries tape edges along the whole row, a tape-wash number cell, tape-ink version text, and a hatched tape tag naming the break ("Old after deploy", "A's page to B"). A switch in the log head flips between your headers and the suggested headers: a segmented pair, square, ink border, the active half filled with ink. Below 820px each entry becomes a slip.

### Suggested headers
Typed headers in a shaded block with an ink border, a list of what changed and why, and a comparison table where the better figure is sound green and the worse is ink bold.

## Do's and Don'ts

### Do:
- **Do** print every rule, label, title and button in the form ink (#0e4a5c) and its fades; type every value in Courier Prime black (#1b1b1b).
- **Do** give each holder its carbon tint wherever it appears: pink for the browser, canary for the CDN, white for the origin.
- **Do** lay tamper tape (3px edges, a hatched tag, tape-ink text) across every entry where custody broke, and pair it with words naming the break.
- **Do** draw boxes with 1px rules and square corners, headed by a shaded title strip.
- **Do** print the form blank, with its ruled rows empty, before any headers are read.
- **Do** pair every outcome color or icon with a word, and quote the header text behind every finding.
- **Do** keep tables real tables underneath; the mobile slip is a layout of the same rows.

### Don't:
- **Don't** use red for anything but broken custody or a failure that stops the user: not for event bands, a server that is down, emphasis or decoration.
- **Don't** add drop or ambient shadows or rounded corners; the only shadows are inset printed bands (tape edges, the active tab).
- **Don't** set typed values in Barlow or printed labels in Courier Prime.
- **Don't** use the carbon tints as general accents; canary's only other job is the highlighter.
- **Don't** add uppercase tracked captions or eyebrow labels over titles.
- **Don't** use gradients except the tape hatching and the ledger lines of the headers field.

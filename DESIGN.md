---
name: Two Stacks
description: Midcentury jazz poster lettering and illustrated playing cards on emerald felt.
colors:
  forest: "#08392e"
  deep: "#042c24"
  honey: "#ffca55"
  gold: "#f3bb5c"
  brass-face: "#ffce57"
  brass-ink: "#412605"
  cost: "#ffe4a8"
  free: "#bfffd4"
  garnet: "#9f1d21"
  suit-red: "#c22027"
  red: "#b1242a"
  ink: "#192f26"
  muted: "#54675b"
  light: "#e4eedb"
  paper: "#fff6e2"
  suit-black: "#161e1c"
  card-stock: "#fff9e9"
  field: "#fffdf6"
  field-ink: "#193e2f"
  segment: "#efe2c4"
  on-forest: "#fff7df"
  focus-felt: "#ffda7c"
  focus-paper: "#90601c"
typography:
  headline:
    fontFamily: "Calistoga, Georgia, serif"
    fontSize: "clamp(1.7rem, 2.1vw, 2rem)"
    fontWeight: 400
    lineHeight: 1.12
    letterSpacing: "-0.02em"
  turn:
    fontFamily: "Calistoga, Georgia, serif"
    fontSize: "clamp(1.3rem, 3.15dvh, 1.9rem)"
    fontWeight: 400
    lineHeight: 1.14
    letterSpacing: "0.005em"
  body:
    fontFamily: "'Nunito Variable', ui-rounded, 'Avenir Next', sans-serif"
    fontSize: "100%"
    fontWeight: 650
    lineHeight: 1.45
  menu:
    fontFamily: "'Nunito Variable', ui-rounded, 'Avenir Next', sans-serif"
    fontSize: "clamp(1.2rem, 2.45dvh, 1.52rem)"
    fontWeight: 950
    lineHeight: 1.18
    letterSpacing: "-0.02em"
  action:
    fontFamily: "'Nunito Variable', ui-rounded, 'Avenir Next', sans-serif"
    fontSize: "1.125rem"
    fontWeight: 900
    lineHeight: 1.18
    letterSpacing: "-0.015em"
  field:
    fontFamily: "'Nunito Variable', ui-rounded, 'Avenir Next', sans-serif"
    fontSize: "1.06rem"
    fontWeight: 750
    lineHeight: 1.45
  segment:
    fontFamily: "'Nunito Variable', ui-rounded, 'Avenir Next', sans-serif"
    fontSize: "0.98rem"
    fontWeight: 850
    lineHeight: 1.16
  pile:
    fontFamily: "'Nunito Variable', ui-rounded, 'Avenir Next', sans-serif"
    fontSize: "clamp(0.95rem, 2.15dvh, 1.15rem)"
    fontWeight: 850
    lineHeight: 1.15
rounded:
  segment: "11px"
  field: "12px"
  track: "14px"
  action: "15px"
  menu: "18px"
  sheet: "26px"
  circle: "50%"
  card: "7% / 5%"
spacing:
  label-gap: "6px"
  icon-gap: "0.58em"
  utility-gap: "12px"
  row-gap: "14px"
  form-gap: "20px"
  rail: "clamp(20px, 3.8vmin, 44px)"
  table-rail: "clamp(15px, 2.9vmin, 30px)"
  sheet: "clamp(22px, 3.8vmin, 34px)"
components:
  button-primary:
    textColor: "{colors.brass-ink}"
    typography: "{typography.action}"
    rounded: "{rounded.action}"
    padding: "0.7em 1.15em 0.74em"
    width: "100%"
  menu-solo:
    textColor: "{colors.brass-ink}"
    typography: "{typography.menu}"
    rounded: "{rounded.menu}"
    padding: "0.7em 1.15em 0.74em"
    width: "100%"
  menu-friends:
    textColor: "{colors.ink}"
    typography: "{typography.menu}"
    rounded: "{rounded.menu}"
    padding: "0.7em 1.15em 0.74em"
    width: "100%"
  menu-rules:
    textColor: "{colors.paper}"
    padding: "0.55em 1em"
  utility:
    rounded: "{rounded.circle}"
    size: "46px"
  button-copy:
    backgroundColor: "{colors.forest}"
    textColor: "{colors.on-forest}"
    rounded: "{rounded.field}"
    padding: "8px 14px"
  name-field:
    backgroundColor: "{colors.field}"
    textColor: "{colors.field-ink}"
    typography: "{typography.field}"
    rounded: "{rounded.field}"
    padding: "10px 14px"
    width: "100%"
  segments:
    backgroundColor: "{colors.segment}"
    rounded: "{rounded.track}"
    padding: "4px"
  segment-selected:
    backgroundColor: "{colors.forest}"
    textColor: "{colors.on-forest}"
    typography: "{typography.segment}"
    rounded: "{rounded.segment}"
    padding: "6px"
  sheet:
    textColor: "{colors.ink}"
    rounded: "{rounded.sheet}"
    padding: "{spacing.sheet}"
    width: "min(440px, calc(100vw - 32px))"
  hand-card:
    rounded: "{rounded.card}"
    width: "min(13.6dvh, 21vw, 140px)"
  pile-label:
    typography: "{typography.pile}"
    height: "30px"
---

# Two Stacks design system

## Overview

**Creative North Star** “A jazz club card table”

The title takes its sweeping curves and cream lettering from a midcentury jazz poster. The lion king and fox queen share their ink and warm paper tones with the nine player portraits.

Play takes place on one continuous stretch of felt. A highlight along the edge of a button invites a press. A lifted card shows which rank the player has picked. Both stacks keep their point values close to the cards.

**Key characteristics**

- Emerald felt, ivory stock, garnet backs and brass trim.
- Hand-lettered title, rounded controls and tabular scores.
- Animal illustrations framed by crisp, readable card indices.

## Colors

### Primary

Deep green sits behind the felt. Forest green marks the selected option on paper and carries short actions such as Copy link.

### Secondary

Brass catches the light on raised controls. Honey fills check marks and New tags. Gold outlines a chosen portrait. Warm cream marks a penalty and mint marks a free play.

**The score rule.** Print the point value beside its stack even when color already distinguishes a free play from a penalty.

### Tertiary

Garnet sits beneath the patterned back. Hearts and diamonds use bright red on the cards and a darker red in the turn history.

### Neutral

Use ivory text on the cloth and dark green ink on paper. Light sage carries seat details on felt. Muted green carries secondary text on paper. Black suit ink keeps clubs and spades distinct from the illustrations.

## Typography

The title uses the supplied wordmark artwork. Calistoga gives sheet headings and turn prompts their broad, curved serifs. Nunito Variable carries instructions, names, controls and scores. Increase the weight for actions and keep the digits tabular so totals line up.

**The index rule.** Draw ranks and suit marks from the card data. Keep the corner indices readable when the hand overlaps.

## Layout

Size the outer rail to the shorter viewport dimension and respect safe areas. At an aspect ratio of 4∶5 or narrower, use the portrait artwork. With little vertical space, move the menu beside the title.

During play, crop in on the felt. Give opponents, the three piles, the turn prompt, the hand and the actions their own rows. At 740px and below, tighten the opponent row and simplify pile labels. At heights up to 600px and ratios of 6∶5 or wider, put the piles on the left and the hand on the right. Keep the opponents above both.

Sheets center their content within a 440px frame. The guide and history widen to 490px and the lobby to 500px. On phones, let the frame shrink with the viewport and scroll long dialogs internally.

## Elevation & Depth

Cards cast a tight contact shadow and a softer shadow on the cloth. Offset sheets under each stack reveal its depth. The draw pile grows thinner as the deck runs down. Buttons have a bright upper edge, a darker lower rim and a soft shadow. Dialogs cast the broadest shadow over dimmed felt.

## Shapes

Every card keeps a 5∶7 silhouette with equal physical corner curves. Circular frames hold portraits, utility icons and the stock count. Thin inset lines follow the rounded contours of paper sheets and menu buttons.

## Components

### Menu and controls

Pair Play solo with a brass face and Play with friends with an ivory face. How to play sits directly on the cloth between two fine rules. Use the book icon again when space allows only a round button. Give each icon button a spoken action label.

Raised controls lift 2px on hover and move down 3px on press. Keyboard focus uses a light gold outline on felt and dark brass on paper. The name field uses a green border and a close, translucent outline.

### Sheets and scores

Keep the field label above the input. Mark the current segment with a solid green fill and a pressed state. Place errors beside the form in dark red on pale peach. In results, highlight the winner’s row and align totals on the right.

On wide tables, keep an ivory score pad to the right of the cards. Hold player rows in seat order, tint the current round gold and mark each win with a check. On small screens the trophy button opens the same grid in a sheet. Sort the final standings by wins.

### Hand and stacks

Lift a focused or selected card and outline its face in gold. Show the cost on each available stack. A staged card gets a check mark and a slight tilt. The confirmation button shows the combined score when the play is ready.

Deal cards in sequence and let each land in its actual slot. With reduced motion, show the open fan immediately, skip card flights and keep selection cues visible.

## Do's and Don'ts

- **Do** use the same printed faces for the opening fan, the hand and cards in flight.
- **Do** give keyboard and touch players the same score preview as pointer users.
- **Do** keep opponents’ cards face down until played.
- **Don't** use suit color to imply a scoring advantage.
- **Don't** cover a rank or the confirmation total with artwork.
- **Don't** make dragging the only way to play a card.

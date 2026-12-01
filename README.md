# WhiteBIT Futures Trading Tournament — Landing Page

Static site, no build step. Pure HTML/CSS/JS (`index.html`, `styles.css`, `app.js`).

## Run locally

```bash
python3 -m http.server 8080
# open http://localhost:8080
```

## Deploy

Upload the folder to any static host (Vercel, Netlify, GitHub Pages):

- **Vercel:** `vercel deploy --prod` in this folder (framework preset: Other)
- **Netlify:** drag-and-drop the folder at app.netlify.com/drop
- **GitHub Pages:** push the folder to a repo, enable Pages on the root

## User states

Three states drive the whole page. Review them with:

- The floating **State Preview** pill bar (bottom of viewport), or
- URL parameters: `?state=logged_out` · `?state=logged_in` · `?state=joined`

Flows: `Log in` opens a demo login modal (prefilled `romanenkos#8816`) → logged in;
`Join` enrolls → joined; in joined state the header shows a non-clickable
"Joined" pill plus the primary "Trade Futures" action.

## Theming

All colors are semantic tokens in a single `:root` block at the top of
`styles.css` (`--bg-primary`, `--surface-card`, `--accent-primary`,
`--podium-1/2/3`, …). A second color variant only requires editing that block.

## Accessibility

Keyboard-operable accordion, modal (focus trap, Esc), visible focus rings,
ARIA labels/roles on interactive elements, `prefers-reduced-motion` respected.

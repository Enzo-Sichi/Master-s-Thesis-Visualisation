# Master-s-Thesis-Visualisation
Interactive visualisations for the work I realised in my master thesis.

## Local development
1) Start a local static server:
	- Python: `python -m http.server 8000`
	- Node: `npx serve`
2) Open `http://localhost:8000` in your browser.
3) Edit HTML/CSS/JS and refresh to see changes.

## Structure
- `index.html`: single-page shell and UI layout.
- `app.js`: UI wiring, chapter switching, and live updates.
- `mueller.js`: physics (Mueller matrices + Stokes transforms).
- `poincare.js`: Three.js scene setup and rendering.
- `style.css`: visual design.

online hosting : : https://enzo-sichi.github.io/Master-s-Thesis-Visualisation/
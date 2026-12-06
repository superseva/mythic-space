# mythic-space
Unofficial Mythic Space System for Foundry VTT.

## Character actor

`system.json` declares the `character` Actor type and loads `main.js` as the
system ES module entry point. `main.js` registers the character `TypeDataModel`
and ApplicationV2 sheet during `init`, exposes stress and supplies as token HUD
values, and logs when the system is ready.

The sheet template is `templates/character-sheet.hbs`. Its data fields follow
the structure in `template.json`.

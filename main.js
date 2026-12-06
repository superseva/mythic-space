import { CharacterData, CharacterSheet } from "./src/character.js";

const SYSTEM_ID = "mythic-space";

Hooks.once("init", () => {
  console.info(`${SYSTEM_ID} | Initializing`);

  CONFIG.Actor.dataModels.character = CharacterData;
  CONFIG.Actor.trackableAttributes = {
    ...CONFIG.Actor.trackableAttributes,
    character: {
      ...CONFIG.Actor.trackableAttributes.character,
      bar: [],
      value: ["stress.current", "supplies.current"]
    }
  };

  Actors.registerSheet(SYSTEM_ID, CharacterSheet, {
    types: ["character"],
    makeDefault: true
  });
});

Hooks.once("ready", () => {
  console.info(`${SYSTEM_ID} | Ready`);
});

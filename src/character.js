const { BooleanField, NumberField, SchemaField } = foundry.data.fields;
const { HandlebarsApplicationMixin } = foundry.applications.api;

const scoreField = () => new SchemaField({
  value: new NumberField({ required: true, integer: true, min: 0, initial: 0 }),
  xp: new NumberField({ required: true, integer: true, min: 0, initial: 0 })
});

const counterField = (initial = 0) => new NumberField({
  required: true,
  integer: true,
  min: 0,
  initial
});

export class CharacterData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      attributes: new SchemaField({
        Discipline: scoreField(),
        Physique: scoreField(),
        Reflex: scoreField(),
        Wits: scoreField()
      }),
      shaken: new BooleanField({ required: true, initial: false }),
      wounded: new BooleanField({ required: true, initial: false }),
      stress: new SchemaField({
        current: counterField()
      }),
      supplies: new SchemaField({
        current: counterField(5)
      }),
      tokens: new SchemaField({
        AccurateMisfire: counterField(),
        "DodgeOff-Guard": counterField(),
        EmpoweredWeakened: counterField(),
        FleetImmobilized: counterField(),
        FortifiedVulnerable: counterField(),
        OverwatchJammed: counterField(),
        RegenBurn: counterField(),
        stunned: counterField()
      })
    };
  }
}

export class CharacterSheet extends HandlebarsApplicationMixin(
  foundry.applications.sheets.ActorSheetV2
) {
  static DEFAULT_OPTIONS = {
    classes: ["mythic-space", "sheet", "actor", "character"],
    tag: "form",
    position: { width: 640, height: 720 },
    form: {
      submitOnChange: true,
      closeOnSubmit: false
    }
  };

  static PARTS = {
    main: {
      template: "systems/mythic-space/templates/character-sheet.hbs"
    }
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    context.actor = this.actor;
    context.system = this.actor.system;
    return context;
  }
}

const { BooleanField, NumberField, SchemaField } = foundry.data.fields;
const { HandlebarsApplicationMixin } = foundry.applications.api;

const scoreField = () => new SchemaField({
  value: new NumberField({ required: true, integer: true, initial: 0 }),
  xp: new NumberField({ required: true, integer: true, min: 0, initial: 0 })
});

const counterField = (initial = 0) => new NumberField({
  required: true,
  integer: true,
  min: 0,
  initial
});

const tokenField = () => new NumberField({
  required: true,
  integer: true,
  min: -3,
  max: 3,
  initial: 0
});

const TOKEN_LABELS = {
  AccurateMisfire: { positive: "Accurate", negative: "Misfire" },
  "DodgeOff-Guard": { positive: "Dodge", negative: "Off-Guard" },
  EmpoweredWeakened: { positive: "Empowered", negative: "Weakened" },
  FleetImmobilized: { positive: "Fleet", negative: "Immobilized" },
  FortifiedVulnerable: { positive: "Fortified", negative: "Vulnerable" },
  OverwatchJammed: { positive: "Overwatch", negative: "Jammed" },
  RegenBurn: { positive: "Regen", negative: "Burn" }
};

const ATTRIBUTE_ORDER = ["Physique", "Reflex", "Discipline", "Wits"];
const RESOURCE_DEFINITIONS = [
  { name: "shields", label: "Shields", icon: "fa-shield-halved" },
  { name: "armor", label: "Armor", icon: "fa-shirt" },
  { name: "stress", label: "Stress", icon: "fa-burst" },
  { name: "supplies", label: "Supplies", icon: "fa-box" },
  { name: "mp", label: "MP", icon: "fa-wand-magic-sparkles" }
];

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
      shields: new SchemaField({
        current: counterField()
      }),
      armor: new SchemaField({
        current: counterField()
      }),
      stress: new SchemaField({
        current: counterField()
      }),
      supplies: new SchemaField({
        current: counterField(5)
      }),
      mp: new SchemaField({
        current: counterField()
      }),
      tokens: new SchemaField({
        AccurateMisfire: tokenField(),
        "DodgeOff-Guard": tokenField(),
        EmpoweredWeakened: tokenField(),
        FleetImmobilized: tokenField(),
        FortifiedVulnerable: tokenField(),
        OverwatchJammed: tokenField(),
        RegenBurn: tokenField(),
        stunned: new NumberField({
          required: true,
          integer: true,
          min: 0,
          max: 3,
          initial: 0
        })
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
    position: { width: 760, height: 720 },
    window: { resizable: true },
    form: {
      submitOnChange: true,
      closeOnSubmit: false
    },
    actions: {
      adjustToken: this.adjustToken,
      spendToken: this.spendToken,
      clearTokens: this.clearTokens,
      addStun: this.addStun,
      adjustResource: this.adjustResource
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
    context.attributeRows = ATTRIBUTE_ORDER.map(name => ({
      name,
      ...this.actor.system.attributes[name]
    }));
    context.resourceRows = RESOURCE_DEFINITIONS.map(resource => {
      const current = this.actor.system[resource.name].current;
      return {
        ...resource,
        current,
        decrementDisabled: !context.editable || current <= 0,
        incrementDisabled: !context.editable
      };
    });
    context.clearTokensDisabled = !context.editable
      || Object.values(this.actor.system.tokens).every(value => value === 0);
    context.stunDisabled = !context.editable || this.actor.system.tokens.stunned >= 3;
    context.stunCircles = Array.from({ length: 3 }, (_, index) => {
      const active = index < this.actor.system.tokens.stunned;
      return {
        active,
        disabled: !context.editable || !active
      };
    });
    context.tokenRows = Object.entries(TOKEN_LABELS).map(([name, labels]) => {
      const value = this.actor.system.tokens[name];
      return {
        name,
        positiveLabel: labels.positive,
        negativeLabel: labels.negative,
        value,
        positiveDisabled: !context.editable || value >= 3,
        negativeDisabled: !context.editable || value <= -3,
        polarity: value > 0 ? "positive" : value < 0 ? "negative" : "",
        circles: Array.from({ length: 3 }, (_, index) => {
          const active = index < Math.abs(value);
          return {
            active,
            disabled: !context.editable || !active,
            spendLabel: value > 0 ? labels.positive : labels.negative
          };
        })
      };
    });
    return context;
  }

  static async adjustToken(_event, target) {
    const token = target.dataset.token;
    const delta = Number(target.dataset.delta);
    if (!Object.hasOwn(this.actor.system.tokens, token) || ![-1, 1].includes(delta)) {
      throw new Error("Invalid character token adjustment.");
    }

    const current = this.actor.system.tokens[token];
    const value = Math.max(-3, Math.min(3, current + delta));
    if (value !== current) {
      await this.actor.update({ [`system.tokens.${token}`]: value });
    }
  }

  static async spendToken(_event, target) {
    const token = target.dataset.token;
    if (!Object.hasOwn(this.actor.system.tokens, token)) {
      throw new Error("Invalid character token.");
    }

    const current = this.actor.system.tokens[token];
    if (current !== 0) {
      const value = current - Math.sign(current);
      await this.actor.update({ [`system.tokens.${token}`]: value });
    }
  }

  static async clearTokens() {
    const updates = Object.fromEntries(
      Object.keys(this.actor.system.tokens).map(token => [`system.tokens.${token}`, 0])
    );
    await this.actor.update(updates);
  }

  static async addStun() {
    const current = this.actor.system.tokens.stunned;
    if (current < 3) {
      await this.actor.update({ "system.tokens.stunned": current + 1 });
    }
  }

  static async adjustResource(_event, target) {
    const resource = target.dataset.resource;
    const delta = Number(target.dataset.delta);
    if (
      !RESOURCE_DEFINITIONS.some(definition => definition.name === resource)
      || ![-1, 1].includes(delta)
    ) {
      throw new Error("Invalid character resource adjustment.");
    }

    const current = this.actor.system[resource].current;
    const value = Math.max(0, current + delta);
    if (value !== current) {
      await this.actor.update({ [`system.${resource}.current`]: value });
    }
  }
}

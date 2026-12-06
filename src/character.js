import { CUSTOM_STATUS_MAP } from "./custom-status-map.js";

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

const CUSTOM_STATUS_BY_ID = Object.fromEntries(
  CUSTOM_STATUS_MAP.map(status => [status.id, status])
);

const TOKEN_STATUS_IDS = {
  AccurateMisfire: { positive: "accurate", negative: "misfire" },
  "DodgeOff-Guard": { positive: "dodge", negative: "off-guard" },
  EmpoweredWeakened: { positive: "empowered", negative: "weakened" },
  FleetImmobilized: { positive: "fleet", negative: "immobilized" },
  FortifiedVulnerable: { positive: "fortified", negative: "vulnerable" },
  OverwatchJammed: { positive: "overwatch", negative: "jammed" },
  RegenBurn: { positive: "regen", negative: "burn" }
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
    position: { width: 550, height: 720 },
    window: { resizable: true },
    form: {
      submitOnChange: true,
      closeOnSubmit: false
    },
    actions: {
      rollAttribute: this.rollAttribute,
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
    const stunStatus = CUSTOM_STATUS_BY_ID.stunned;
    context.stunStatus = {
      ...stunStatus,
      tooltip: stunStatus.description || stunStatus.name
    };
    context.stunCircles = Array.from(
      { length: this.actor.system.tokens.stunned },
      () => ({
        active: true,
        disabled: !context.editable,
        img: stunStatus.img
      })
    );
    context.tokenRows = Object.entries(TOKEN_STATUS_IDS).map(([name, statusIds]) => {
      const value = this.actor.system.tokens[name];
      const positiveStatus = CUSTOM_STATUS_BY_ID[statusIds.positive];
      const negativeStatus = CUSTOM_STATUS_BY_ID[statusIds.negative];
      return {
        name,
        positiveStatus: {
          ...positiveStatus,
          tooltip: positiveStatus.description || positiveStatus.name
        },
        negativeStatus: {
          ...negativeStatus,
          tooltip: negativeStatus.description || negativeStatus.name
        },
        value,
        positiveDisabled: !context.editable || value >= 3,
        negativeDisabled: !context.editable || value <= -3,
        polarity: value > 0 ? "positive" : value < 0 ? "negative" : "",
        circles: Array.from(
          { length: Math.abs(value) },
          () => ({
            active: true,
            disabled: !context.editable,
            spendLabel: value > 0 ? positiveStatus.name : negativeStatus.name,
            img: value > 0 ? positiveStatus.img : negativeStatus.img
          })
        )
      };
    });
    return context;
  }

  static async rollAttribute(_event, target) {
    const attribute = target.dataset.attribute;
    if (!ATTRIBUTE_ORDER.includes(attribute)) {
      throw new Error("Invalid character attribute roll.");
    }

    const attributeValue = this.actor.system.attributes[attribute].value;
    const content = document.createElement("div");
    const description = document.createElement("p");
    description.textContent = `Roll 1d20 + ${attribute} + modifier.`;
    const modifierGroup = document.createElement("div");
    modifierGroup.classList.add("form-group");
    const modifierLabel = document.createElement("label");
    modifierLabel.htmlFor = "mythic-space-roll-modifier";
    modifierLabel.textContent = "Modifier";
    const modifierInput = document.createElement("input");
    modifierInput.id = "mythic-space-roll-modifier";
    modifierInput.name = "modifier";
    modifierInput.type = "number";
    modifierInput.step = "any";
    modifierInput.defaultValue = "0";
    modifierInput.value = "0";
    modifierInput.required = true;
    modifierGroup.append(modifierLabel, modifierInput);
    content.append(description, modifierGroup);

    const rollModes = {
      advantage: { label: "Advantage", dice: "2d20kh" },
      normal: { label: "Normal Roll", dice: "1d20" },
      disadvantage: { label: "Disadvantage", dice: "2d20kl" }
    };
    const buttons = Object.entries(rollModes).map(([mode, options]) => ({
      action: mode,
      label: options.label,
      default: mode === "normal",
      callback: (_event, _button, dialog) => {
        const input = dialog.element.querySelector('input[name="modifier"]');
        if (!(input instanceof HTMLInputElement)) {
          throw new Error("The attribute roll modifier input is missing.");
        }
        if (!input.reportValidity()) return null;

        const modifier = input.valueAsNumber;
        if (!Number.isFinite(modifier)) {
          ui.notifications.warn("Enter a valid roll modifier.");
          return null;
        }
        return { mode, modifier };
      }
    }));

    new foundry.applications.api.DialogV2({
      window: { title: `${attribute} Roll` },
      content,
      buttons,
      submit: async result => {
        if (!result) return;

        const { dice } = rollModes[result.mode];
        const roll = new Roll(
          `${dice} + @attribute + @modifier`,
          { attribute: attributeValue, modifier: result.modifier }
        );
        await roll.evaluate();
        await roll.toMessage({
          speaker: ChatMessage.getSpeaker({ actor: this.actor }),
          flavor: `${this.actor.name} - ${attribute} (${rollModes[result.mode].label})`
        });
      }
    }).render({ force: true });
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

/**
 * Azeroth Character Creator — content.
 * Factions, the 16 species and 13 classes of D&D: World of Warcraft, origins
 * from across Azeroth tied to the Honor's End campaign, and the full
 * character questionnaire.
 */

export const FACTIONS = {
  horde: {
    label: "Horde",
    motto: "Strength. Honor. The warchief's call.",
    blurb: "Orcs, trolls, tauren, Forsaken, blood elves and goblins, bound together by Thrall's New Horde. In Honor's End, the Horde is the party's home, and Garrosh Hellscream is its new warchief.",
    icon: "fa-solid fa-fire-flame-curved",
  },
  alliance: {
    label: "Alliance",
    motto: "For the Light, for the realms of the east and west.",
    blurb: "Humans, dwarves, gnomes, night elves, draenei and worgen. Alliance characters join a Horde-focused party as envoys, deserters, neutral agents or Theramore's peacemakers.",
    icon: "fa-solid fa-shield-halved",
  },
  neutral: {
    label: "Neutral",
    motto: "Neither banner. Every road.",
    blurb: "Argent Dawn, Kirin Tor, Cenarion Circle, goblin cartels and wanderers who answer to no warchief or king. The easiest way to fit any species into a mixed party.",
    icon: "fa-solid fa-scale-balanced",
  },
};

/* The 16 species of D&D: World of Warcraft. faction = the usual allegiance. */
export const SPECIES = {
  orc: { label: "Orc", faction: "horde", homeland: "Durotar, Orgrimmar", options: ["Frostwolf", "Warsong", "Blackrock", "Mag'har (Draenor-born)", "Dragonmaw"], optionLabel: "Clan",
    blurb: "Children of Draenor, freed from demon blood and internment by Thrall. Proud, fierce and bound by a code of honor the new warchief swears he will keep.", icon: "fa-solid fa-hand-fist" },
  troll: { label: "Troll", faction: "horde", homeland: "Echo Isles, Sen'jin Village", options: ["Darkspear", "Zandalari", "Sandfury", "Amani (exile)"], optionLabel: "Tribe",
    blurb: "Lanky, tusked survivors who regenerate from wounds and speak with the loa. Vol'jin's Darkspear owe their lives to Thrall, and they don't trust Garrosh.", icon: "fa-solid fa-skull" },
  tauren: { label: "Tauren", faction: "horde", homeland: "Mulgore, Thunder Bluff", options: ["Bloodhoof", "Runetotem", "Ragetotem", "Grimtotem (exile)", "Highmountain"], optionLabel: "Tribe",
    blurb: "Gentle giants of the plains who follow the Earth Mother. Cairne Bloodhoof united them; Magatha Grimtotem waits for him to fall.", icon: "fa-solid fa-feather" },
  forsaken: { label: "Forsaken", faction: "horde", homeland: "Tirisfal Glades, the Undercity", options: ["Deathstalker", "Royal Apothecary", "Brill townsfolk", "Lordaeron noble (once)"], optionLabel: "Calling",
    blurb: "Undead who broke free of the Lich King under Sylvanas Windrunner. They remember their old lives, and the living rarely let them forget it.", icon: "fa-solid fa-ghost" },
  goblin: { label: "Goblin", faction: "horde", homeland: "Kezan, Ratchet, Booty Bay", options: ["Bilgewater Cartel", "Steamwheedle Cartel", "Venture Company (ex)", "Blackwater Raiders"], optionLabel: "Cartel",
    blurb: "Inventors, merchants and explosives enthusiasts. Every war is a market, and every market has an angle.", icon: "fa-solid fa-coins" },
  elf: { label: "Elf", faction: "both", homeland: "Quel'Thalas or Teldrassil", options: ["Blood elf (Horde)", "Night elf (Alliance)", "Void elf", "Nightborne", "High elf"], optionLabel: "Heritage",
    blurb: "Long-lived and steeped in magic. Blood elves serve the Horde, night elves the Alliance; the book's heritages cover the rest. Pick your heritage to set your usual faction.", icon: "fa-solid fa-leaf" },
  vulpera: { label: "Vulpera", faction: "horde", homeland: "Vol'dun", options: ["Caravan scout", "Caravan trader", "Desert mystic"], optionLabel: "Caravan role",
    blurb: "Clever fox-folk of the desert caravans, scrappy and resourceful. They joined the Horde for the shelter of its banner.", icon: "fa-solid fa-paw" },
  human: { label: "Human", faction: "alliance", homeland: "Stormwind, Westfall, Kul Tiras", options: ["Stormwind", "Kul Tiran", "Lordaeron refugee", "Westfall farmer", "Theramore citizen"], optionLabel: "Homeland",
    blurb: "Adaptable, ambitious and divided. Stormwind's court leans toward war with the Horde; Jaina's Theramore wants peace.", icon: "fa-solid fa-crown" },
  dwarf: { label: "Dwarf", faction: "alliance", homeland: "Dun Morogh, Ironforge", options: ["Bronzebeard", "Wildhammer", "Dark Iron", "Frostborn"], optionLabel: "Clan",
    blurb: "Stout delvers and gryphon riders, hungry for lost titan history. The book names four clans: Bronzebeard, Dark Iron, Wildhammer and Frostborn.", icon: "fa-solid fa-hammer" },
  draenei: { label: "Draenei", faction: "alliance", homeland: "Azuremyst Isle, the Exodar", options: ["Vindicator", "Anchorite", "Artificer", "Lightforged"], optionLabel: "Calling",
    blurb: "Exiles from Argus who fled the Burning Legion for millennia and crashed onto Azeroth. Devoted to the Light, and wary of orcs with good reason.", icon: "fa-solid fa-gem" },
  worgen: { label: "Worgen", faction: "alliance", homeland: "Gilneas", options: ["Gilnean noble", "Gilnean commoner", "Druid of the Pack", "Feral survivor"], optionLabel: "Background",
    blurb: "Gilneans cursed with the wolf, who learned to master the beast inside. Shadowfang Keep's history is their history.", icon: "fa-solid fa-moon" },
  mechagnome: { label: "Mechagnome", faction: "alliance", homeland: "Mechagon", options: ["Tinkerer", "Rustbolt resistance", "Gnomeregan cousin"], optionLabel: "Calling",
    blurb: "Gnomes who rebuilt themselves with machinery. Practical, curious and always a little bit upgradeable.", icon: "fa-solid fa-gears" },
  pandaren: { label: "Pandaren", faction: "both", homeland: "The Wandering Isle, Pandaria", options: ["Huojin (Horde)", "Tushui (Alliance)", "Brewmaster wanderer"], optionLabel: "Philosophy",
    blurb: "Seekers of balance. The Huojin value bold action and lean Horde; the Tushui value discipline and lean Alliance.", icon: "fa-solid fa-mug-hot" },
  dracthyr: { label: "Dracthyr", faction: "both", homeland: "The Forbidden Reach", options: ["Bronze-aligned", "Red-aligned", "Green-aligned", "Blue-aligned", "Black-aligned"], optionLabel: "Draconic attunement",
    blurb: "Dragon-kin created long ago by Neltharion and sealed away. The only species that can be an Evoker in the book.", icon: "fa-solid fa-dragon" },
  earthen: { label: "Earthen", faction: "both", homeland: "Khaz Algar", options: ["Machine-speaker", "Delver", "Awakened guardian"], optionLabel: "Calling",
    blurb: "Titan-forged beings of living stone, newly awakened and finding their purpose. Kin to the dwarves in deep history.", icon: "fa-solid fa-mountain" },
  haranir: { label: "Haranir", faction: "both", homeland: "Harandar", options: ["Root-tender", "Wanderer", "Guardian"], optionLabel: "Calling",
    blurb: "An ancient people new to the book. Use the book's species page for their lore; here they make excellent neutral wanderers.", icon: "fa-solid fa-seedling" },
};

/* Which faction a species leans, given its option (Elf heritage, Pandaren philosophy). */
export function speciesFaction(speciesKey, option = "") {
  const s = SPECIES[speciesKey];
  if (!s) return null;
  if (/\(horde\)/i.test(option)) return "horde";
  if (/\(alliance\)/i.test(option)) return "alliance";
  return s.faction;
}

/* Element colors for the combat preview. */
export const ELEMENT_COLORS = {
  physical: "#e6e6e6", fire: "#ff7a1a", frost: "#6fd0ff", arcane: "#c77dff", shadow: "#8a4dff", void: "#7b3fe0",
  holy: "#ffe680", nature: "#6fe36f", lightning: "#7ec8ff", fel: "#7dff3a", unholy: "#a6e35a", lunar: "#d8ecff",
  chi: "#3ff3c0", draconic: "#ffb347", heal: "#9dffb0", blood: "#d42a3c",
};

/**
 * The 13 WoW classes. color = WoW class color. build = the D&D: World of Warcraft
 * mapping (from the book's previews; check the book for exact rules).
 * pose = how the champion is drawn in the preview (melee, ranged, caster).
 * beats = three signature moves, used by the 2D preview and by Azeroth FX's
 * "Watch on the battlefield" showcase.
 */
export const CLASSES = {
  warrior: {
    base: "Fighter", subLevel: 3,
    label: "Warrior", color: "#C69B6D", pose: "melee", build: "Fighter or Barbarian, with the book's Warrior class skin",
    specs: ["Arms", "Fury", "Protection"], blurb: "Masters of steel and fury who wade into the front line and stay there.",
    beats: [
      { label: "Mortal Strike", style: "melee", weapon: "greataxe", dmg: "slashing", element: "physical" },
      { label: "Execute (critical hit)", style: "melee", weapon: "greataxe", dmg: "slashing", element: "physical", crit: true, critStyle: "shake" },
      { label: "Battle Shout", style: "buff", school: "generic", element: "holy" },
    ],
  },
  paladin: {
    base: "Paladin", subLevel: 3,
    label: "Paladin", color: "#F48CBA", pose: "melee", build: "Paladin; Oath of the Holy is new in the book",
    specs: ["Holy", "Protection", "Retribution"], blurb: "Holy warriors who carry the Light into battle, healing allies and smiting foes.",
    beats: [
      { label: "Crusader Strike", style: "melee", weapon: "warhammer", dmg: "bludgeoning", extra: "holy", element: "holy" },
      { label: "Judgment", style: "projectile", school: "holy", element: "holy" },
      { label: "Flash of Light", style: "heal", heal: "holy", element: "holy" },
    ],
  },
  hunter: {
    base: "Ranger", subLevel: 3,
    label: "Hunter", color: "#AAD372", pose: "ranged", build: "Ranger",
    specs: ["Beast Mastery", "Marksmanship", "Survival"], blurb: "Expert trackers who strike from range with bow or rifle, a loyal beast at their side.",
    beats: [
      { label: "Aimed Shot", style: "ranged", weapon: "bow", element: "physical" },
      { label: "Steady Shot (rifle)", style: "gun", weapon: "musket", element: "fire" },
      { label: "Kill Command (critical hit)", style: "melee", weapon: "claw", dmg: "slashing", element: "nature", crit: true, critStyle: "none" },
    ],
  },
  rogue: {
    base: "Rogue", subLevel: 3,
    label: "Rogue", color: "#FFF468", pose: "melee", build: "Rogue; Swashbuckler (Outlaw), Soulknife (Subtlety)",
    specs: ["Assassination", "Outlaw", "Subtlety"], blurb: "Daggers in the dark: poisons, ambushes and a talent for vanishing.",
    beats: [
      { label: "Sinister Strike", style: "melee", weapon: "dagger", dmg: "piercing", element: "physical" },
      { label: "Eviscerate (critical hit)", style: "melee", weapon: "dagger", dmg: "piercing", element: "physical", crit: true, critStyle: "double" },
      { label: "Deadly Poison", style: "burst", school: "nature", element: "nature" },
    ],
  },
  priest: {
    base: "Cleric", subLevel: 3,
    label: "Priest", color: "#FFFFFF", pose: "caster", build: "Cleric; Discipline Domain or Shadow Domain (new in the book)",
    specs: ["Discipline", "Holy", "Shadow"], blurb: "Healers of the Light, or masters of the Void who wield shadow to the same end.",
    beats: [
      { label: "Smite", style: "projectile", school: "holy", element: "holy" },
      { label: "Flash Heal", style: "heal", heal: "holy", element: "holy" },
      { label: "Holy Nova", style: "burst", school: "holy", element: "holy" },
    ],
  },
  shaman: {
    base: "Barbarian", subLevel: 3,
    label: "Shaman", color: "#0070DD", pose: "caster", build: "Barbarian base with Totems replacing Primal Knowledge; Path of the Elements",
    specs: ["Elemental", "Enhancement", "Restoration"], blurb: "Speakers for the elements, calling lightning, fire, earth and water.",
    beats: [
      { label: "Lightning Bolt", style: "projectile", school: "lightning", element: "lightning" },
      { label: "Stormstrike", style: "melee", weapon: "maul", dmg: "bludgeoning", extra: "lightning", element: "lightning" },
      { label: "Healing Wave", style: "heal", heal: "tidal", element: "frost" },
    ],
  },
  mage: {
    base: "Wizard", subLevel: 3,
    label: "Mage", color: "#3FC7EB", pose: "caster", build: "Wizard",
    specs: ["Arcane", "Fire", "Frost"], blurb: "Scholars of the arcane who bend fire, frost and raw magic to their will.",
    beats: [
      { label: "Frostbolt", style: "projectile", school: "frost", element: "frost" },
      { label: "Fireball", style: "projectile", school: "fire", element: "fire" },
      { label: "Arcane Explosion", style: "burst", school: "arcane", element: "arcane" },
    ],
  },
  warlock: {
    base: "Warlock", subLevel: 3,
    label: "Warlock", color: "#8788EE", pose: "caster", build: "Warlock",
    specs: ["Affliction", "Demonology", "Destruction"], blurb: "Wielders of shadow and fel who bargain with demons for power.",
    beats: [
      { label: "Shadow Bolt", style: "projectile", school: "shadow", element: "shadow" },
      { label: "Chaos Bolt", style: "projectile", school: "fel", element: "fel" },
      { label: "Rain of Fire", style: "burst", school: "fel", element: "fel" },
    ],
  },
  monk: {
    base: "Monk", subLevel: 3,
    label: "Monk", color: "#00FF98", pose: "melee", build: "Monk; Warrior of Mystic Brews (Brewmaster) in the book",
    specs: ["Brewmaster", "Mistweaver", "Windwalker"], blurb: "Martial artists who channel chi through fists, kicks and healing mists.",
    beats: [
      { label: "Tiger Palm", style: "melee", weapon: "flurry", dmg: "bludgeoning", element: "chi" },
      { label: "Rising Sun Kick (critical hit)", style: "melee", weapon: "unarmed", dmg: "bludgeoning", element: "chi", crit: true, critStyle: "none" },
      { label: "Vivify", style: "heal", heal: "mist", element: "chi" },
    ],
  },
  druid: {
    base: "Druid", subLevel: 3,
    label: "Druid", color: "#FF7C0A", pose: "caster", build: "Druid",
    specs: ["Balance", "Feral", "Guardian", "Restoration"], blurb: "Shapeshifting guardians of nature who call the moon and the wild.",
    beats: [
      { label: "Moonfire", style: "burst", school: "lunar", element: "lunar" },
      { label: "Wrath", style: "projectile", school: "nature", element: "nature" },
      { label: "Rejuvenation", style: "heal", heal: "nature", element: "nature" },
    ],
  },
  deathKnight: {
    base: "Paladin", subLevel: 1,
    label: "Death Knight", color: "#C41E3A", pose: "melee", hero: true, build: "Paladin; Oath of the Ebon Blade, with Blood, Frost or Unholy runes (hero class: starts at level 3+)",
    specs: ["Blood", "Frost", "Unholy"], blurb: "Fallen champions raised by the Lich King, who broke free and kept the runeblade.",
    beats: [
      { label: "Obliterate", style: "melee", weapon: "greatsword", dmg: "slashing", extra: "frost", element: "frost" },
      { label: "Death Coil", style: "projectile", school: "unholy", element: "unholy" },
      { label: "Howling Blast", style: "burst", school: "frost", element: "frost" },
    ],
  },
  demonHunter: {
    base: "Ranger", subLevel: 1,
    label: "Demon Hunter", color: "#A330C9", pose: "melee", hero: true, build: "Ranger; Demon Hunter subclass (hero class: starts at level 3+)",
    specs: ["Havoc", "Vengeance"], blurb: "Illidari who sacrificed everything, including their sight, to wield fel against the Legion.",
    beats: [
      { label: "Chaos Strike", style: "melee", weapon: "warglaive", dmg: "slashing", extra: "fel", hue: 100, element: "fel" },
      { label: "Throw Glaive", style: "ranged", weapon: "warglaive", extra: "fel", hue: 100, element: "fel" },
      { label: "Eye Beam", style: "projectile", school: "fel", element: "fel" },
      { label: "Metamorphosis", style: "buff", school: "fel", element: "fel" },
    ],
  },
  evoker: {
    base: "Sorcerer", subLevel: 3,
    label: "Evoker", color: "#33937F", pose: "caster", hero: true, requires: "dracthyr", build: "Sorcerer; Draconic Sorcery, dracthyr only (hero class: starts at level 3+)",
    specs: ["Devastation", "Preservation", "Augmentation"], blurb: "Dracthyr who wield the magic of all five dragonflights.",
    beats: [
      { label: "Living Flame", style: "projectile", school: "draconic", element: "draconic" },
      { label: "Fire Breath", style: "burst", school: "draconic", element: "fire" },
      { label: "Dream Breath", style: "heal", heal: "dream", element: "nature" },
    ],
  },
};

/*
 * Signature moves for every specialization. The preview and "Watch on the battlefield" play the set
 * for the chosen spec. Beat fields: label, style (melee | ranged | gun | projectile | burst | heal | buff),
 * weapon, offhand ("shield"), dmg, school (an Azeroth FX school), heal (holy | nature | tidal | mist | dream | shadow),
 * element (preview color), extra (school flavor on a melee hit), crit, critStyle (shake | double | holy | fel | none), hue.
 */
const M = (label, weapon, dmg, element = "physical", more = {}) => ({ label, style: "melee", weapon, dmg, element, ...more });
const P = (label, school, element = school, more = {}) => ({ label, style: "projectile", school, element, ...more });
const B = (label, school, element = school, more = {}) => ({ label, style: "burst", school, element, ...more });
const H = (label, heal, element, more = {}) => ({ label, style: "heal", heal, element, ...more });
const U = (label, school, element = school) => ({ label, style: "buff", school, element });
const crit = (critStyle = "shake") => ({ crit: true, critStyle });

export const SPEC_BEATS = {
  warrior: {
    Arms: [M("Mortal Strike", "greataxe", "slashing"), M("Overpower", "greataxe", "slashing"), M("Execute (critical hit)", "greataxe", "slashing", "physical", crit("shake"))],
    Fury: [M("Bloodthirst", "axe", "slashing"), M("Rampage (critical hit)", "axe", "slashing", "physical", crit("double")), U("Enrage", "fire", "fire")],
    Protection: [M("Shield Slam", "sword", "bludgeoning", "physical", { offhand: "shield" }), B("Thunder Clap", "lightning", "lightning"), U("Shield Block", "generic", "holy")],
  },
  paladin: {
    Holy: [P("Holy Shock", "holy"), H("Flash of Light", "holy", "holy"), U("Beacon of Light", "holy")],
    Protection: [P("Avenger's Shield", "holy"), M("Shield of the Righteous", "warhammer", "bludgeoning", "holy", { offhand: "shield", extra: "holy" }), B("Consecration", "holy")],
    Retribution: [M("Crusader Strike", "greatsword", "slashing", "holy", { extra: "holy" }), P("Judgment", "holy"), M("Templar's Verdict (critical hit)", "greatsword", "slashing", "holy", { extra: "holy", ...crit("holy") })],
  },
  hunter: {
    "Beast Mastery": [{ label: "Cobra Shot", style: "ranged", weapon: "bow", element: "nature" }, { label: "Barbed Shot", style: "ranged", weapon: "bow", element: "physical" }, M("Kill Command (critical hit)", "claw", "slashing", "nature", crit("none"))],
    Marksmanship: [{ label: "Aimed Shot", style: "ranged", weapon: "bow", element: "physical" }, { label: "Steady Shot (rifle)", style: "gun", weapon: "musket", element: "fire" }, U("Trueshot", "nature", "nature")],
    Survival: [M("Raptor Strike", "spear", "piercing", "physical"), B("Wildfire Bomb", "fire"), P("Serpent Sting", "nature")],
  },
  rogue: {
    Assassination: [M("Mutilate", "dagger", "piercing", "nature"), B("Deadly Poison", "nature"), M("Envenom (critical hit)", "dagger", "piercing", "nature", crit("double"))],
    Outlaw: [M("Sinister Strike", "sword", "slashing"), { label: "Pistol Shot", style: "gun", weapon: "musket", element: "fire" }, { label: "Between the Eyes (critical hit)", style: "gun", weapon: "musket", element: "fire", ...crit("none") }],
    Subtlety: [M("Shadowstrike", "dagger", "piercing", "shadow", { extra: "shadow" }), B("Shuriken Storm", "shadow"), M("Eviscerate (critical hit)", "dagger", "piercing", "shadow", crit("double"))],
  },
  priest: {
    Discipline: [P("Penance", "holy"), U("Power Word: Shield", "holy"), P("Smite", "holy")],
    Holy: [P("Smite", "holy"), H("Flash Heal", "holy", "holy"), B("Holy Nova", "holy")],
    Shadow: [P("Mind Blast", "void"), B("Shadow Word: Pain", "shadow"), H("Vampiric Embrace", "shadow", "void")],
  },
  shaman: {
    Elemental: [P("Lightning Bolt", "lightning"), P("Lava Burst", "fire"), B("Earthquake", "nature")],
    Enhancement: [M("Stormstrike", "axe", "slashing", "lightning", { extra: "lightning" }), M("Lava Lash", "axe", "slashing", "fire", { extra: "fire" }), B("Crash Lightning", "lightning")],
    Restoration: [H("Riptide", "tidal", "frost"), H("Healing Wave", "tidal", "frost"), P("Flame Shock", "fire")],
  },
  mage: {
    Arcane: [P("Arcane Missiles", "arcane"), P("Arcane Blast", "arcane"), B("Arcane Explosion", "arcane")],
    Fire: [P("Fireball", "fire"), P("Pyroblast", "fire"), B("Flamestrike", "fire")],
    Frost: [P("Frostbolt", "frost"), P("Ice Lance (critical hit)", "frost", "frost", crit("none")), B("Blizzard", "frost")],
  },
  warlock: {
    Affliction: [B("Corruption", "shadow"), P("Unstable Affliction", "shadow"), P("Drain Life", "shadow", "unholy")],
    Demonology: [P("Shadow Bolt", "shadow"), B("Hand of Gul'dan", "fel"), M("Dreadstalker Bite", "bite", "piercing", "fel", { extra: "fel" })],
    Destruction: [P("Incinerate", "fel"), P("Chaos Bolt", "fel"), B("Rain of Fire", "fel")],
  },
  monk: {
    Brewmaster: [B("Keg Smash", "chi"), M("Tiger Palm", "flurry", "bludgeoning", "chi"), U("Celestial Brew", "chi")],
    Mistweaver: [H("Renewing Mist", "mist", "chi"), H("Vivify", "mist", "chi"), M("Tiger Palm", "flurry", "bludgeoning", "chi")],
    Windwalker: [M("Tiger Palm", "flurry", "bludgeoning", "chi"), M("Rising Sun Kick (critical hit)", "unarmed", "bludgeoning", "chi", crit("none")), B("Fists of Fury", "chi")],
  },
  druid: {
    Balance: [B("Moonfire", "lunar"), P("Starsurge", "lunar"), B("Starfall", "lunar")],
    Feral: [M("Shred", "claw", "slashing"), M("Ferocious Bite (critical hit)", "bite", "piercing", "physical", crit("none")), M("Rake", "claw", "slashing")],
    Guardian: [M("Mangle", "bite", "piercing"), M("Thrash", "claw", "slashing"), H("Frenzied Regeneration", "nature", "nature")],
    Restoration: [H("Rejuvenation", "nature", "nature"), H("Regrowth", "nature", "nature"), B("Moonfire", "lunar")],
  },
  deathKnight: {
    Blood: [M("Heart Strike", "greatsword", "slashing", "blood"), B("Blood Boil", "shadow", "blood"), M("Death Strike", "greatsword", "slashing", "blood", { extra: "shadow" })],
    Frost: [M("Obliterate", "sword", "slashing", "frost", { extra: "frost" }), M("Frost Strike (critical hit)", "sword", "slashing", "frost", { extra: "frost", ...crit("shake") }), B("Howling Blast", "frost")],
    Unholy: [M("Scourge Strike", "greatsword", "slashing", "unholy", { extra: "unholy" }), P("Death Coil", "unholy"), B("Outbreak", "unholy")],
  },
  demonHunter: {
    Havoc: [
      M("Chaos Strike", "warglaive", "slashing", "fel", { extra: "fel", hue: 100 }),
      { label: "Throw Glaive", style: "ranged", weapon: "warglaive", extra: "fel", hue: 100, element: "fel" },
      P("Eye Beam", "fel"),
      U("Metamorphosis", "fel"),
    ],
    Vengeance: [
      M("Soul Cleave", "warglaive", "slashing", "fel", { extra: "fel", hue: 100 }),
      B("Sigil of Flame", "fel"),
      U("Demon Spikes", "fel"),
    ],
  },
  evoker: {
    Devastation: [P("Living Flame", "draconic"), P("Disintegrate", "arcane", "arcane"), B("Fire Breath", "draconic", "fire")],
    Preservation: [H("Reversion", "dream", "nature"), H("Dream Breath", "dream", "nature"), P("Living Flame", "draconic")],
    Augmentation: [B("Eruption", "draconic", "draconic"), P("Living Flame", "draconic"), U("Ebon Might", "draconic")],
  },
};

/* What each specialization does, in a line, and its role. */
export const SPEC_INFO = {
  warrior: { Arms: ["Damage", "A two-handed weapon and crushing, well-timed blows."], Fury: ["Damage", "Two weapons and a rising rage."], Protection: ["Tank", "Sword and shield, holding the line."] },
  paladin: { Holy: ["Healer", "Channels the Light to mend allies."], Protection: ["Tank", "A holy shield that strikes back."], Retribution: ["Damage", "A two-handed blade and righteous judgment."] },
  hunter: { "Beast Mastery": ["Damage", "Fights alongside a loyal beast."], Marksmanship: ["Damage", "Precise shots from bow or rifle."], Survival: ["Damage", "Spear, traps and bombs up close."] },
  rogue: { Assassination: ["Damage", "Poisoned daggers that finish what they start."], Outlaw: ["Damage", "A blade, a pistol and a gambler's luck."], Subtlety: ["Damage", "Strikes from the shadows."] },
  priest: { Discipline: ["Healer", "Shields allies and heals by smiting foes."], Holy: ["Healer", "Pure healing light."], Shadow: ["Damage", "Void magic that devours the mind."] },
  shaman: { Elemental: ["Damage", "Lightning, lava and earthquakes."], Enhancement: ["Damage", "Two weapons charged with storm and flame."], Restoration: ["Healer", "Healing waters and tides."] },
  mage: { Arcane: ["Damage", "Raw arcane power."], Fire: ["Damage", "Fireballs and searing flame."], Frost: ["Damage", "Ice that slows and shatters."] },
  warlock: { Affliction: ["Damage", "Curses and creeping shadow."], Demonology: ["Damage", "Commands a host of demons."], Destruction: ["Damage", "Chaotic fel fire."] },
  monk: { Brewmaster: ["Tank", "Staggers blows with brews and a keg."], Mistweaver: ["Healer", "Soothing mists that heal over time."], Windwalker: ["Damage", "A whirlwind of fists and kicks."] },
  druid: { Balance: ["Damage", "Moon and star magic in moonkin form."], Feral: ["Damage", "Claws and bleeds in cat form."], Guardian: ["Tank", "A mighty bear that shrugs off harm."], Restoration: ["Healer", "Nature's healing that blooms over time."] },
  deathKnight: { Blood: ["Tank", "Feeds on enemies to stay standing."], Frost: ["Damage", "Two runeblades and freezing cold."], Unholy: ["Damage", "Plague and the risen dead."] },
  demonHunter: { Havoc: ["Damage", "Twin warglaives and fel fury."], Vengeance: ["Tank", "Sigils and spikes that absorb punishment."] },
  evoker: { Devastation: ["Damage", "Dragonfire and arcane breath."], Preservation: ["Healer", "Emerald dream magic that restores."], Augmentation: ["Support", "Black dragonflight magic that empowers allies."] },
};

/** The moves the preview plays: the chosen spec's, else the class's first spec, else the class default. */
export function beatsFor(classKey, spec) {
  const c = CLASSES[classKey];
  if (!c) return [];
  const sets = SPEC_BEATS[classKey] ?? {};
  return sets[spec] ?? sets[c.specs?.[0]] ?? c.beats;
}

/** [role, one line] for a spec, or null. */
export function specInfo(classKey, spec) {
  return SPEC_INFO[classKey]?.[spec] ?? null;
}

/* 2024 Player's Handbook backgrounds, for the "suggested background" field. */
export const BACKGROUNDS = ["Acolyte", "Artisan", "Charlatan", "Criminal", "Entertainer", "Farmer", "Guard", "Guide", "Hermit", "Merchant", "Noble", "Sage", "Sailor", "Scribe", "Soldier", "Wayfarer"];

/* Origins from across Azeroth. renown = a starting faction from the book; hook = tie to Honor's End. */
export const ORIGINS = [
  // Horde
  { id: "valley-of-trials", faction: "horde", region: "Durotar", name: "Valley of Trials Recruit", background: "Soldier", renown: "Orgrimmar",
    summary: "You earned your first scars in the canyons where every young Horde warrior is tested.", hook: "Garrosh honors you in Razor Hill in session one. He remembers your name." },
  { id: "razor-hill-militia", faction: "horde", region: "Durotar", name: "Razor Hill Militia", background: "Guard", renown: "Orgrimmar",
    summary: "You walked the walls of Razor Hill and know every caravan route on the Southfury.", hook: "The first false-flag raid hits a caravan you were meant to guard." },
  { id: "echo-isles", faction: "horde", region: "Durotar coast", name: "Echo Isles Initiate", background: "Acolyte", renown: "Darkspear Trolls",
    summary: "You were raised among the Darkspear, learning the loa's voices by firelight.", hook: "Vol'jin asks you to keep an eye on the new warchief." },
  { id: "bloodhoof-village", faction: "horde", region: "Mulgore", name: "Plainsrunner of Bloodhoof Village", background: "Guide", renown: "Thunder Bluff",
    summary: "You ran the grasslands of Mulgore, hunting and herding beneath Cairne's protection.", hook: "Cairne once judged a dispute in your family's favor." },
  { id: "elder-rise", faction: "horde", region: "Thunder Bluff", name: "Apprentice of the Elder Rise", background: "Sage", renown: "Thunder Bluff",
    summary: "You studied druidic lore with the Runetotem elders high on the mesas.", hook: "Hamuul Runetotem trusts you, and so does Magatha. Only one of them deserves it." },
  { id: "grimtotem-exile", faction: "horde", region: "Stonetalon Mountains", name: "Grimtotem Exile", background: "Wayfarer", renown: "Thunder Bluff",
    summary: "You left the Grimtotem when you saw what Magatha's ambition would cost.", hook: "You know the Elder Crone's secrets, and she knows you know." },
  { id: "crossroads-caravan", faction: "horde", region: "The Barrens", name: "Crossroads Caravan Guard", background: "Guard", renown: "Orgrimmar",
    summary: "You rode kodo caravans between the Crossroads, Ratchet and Orgrimmar.", hook: "The Crossroads is your home. In Act II it burns." },
  { id: "warsong-lumber", faction: "horde", region: "Ashenvale", name: "Warsong Lumber Crew", background: "Artisan", renown: "Orgrimmar",
    summary: "You felled timber on the Ashenvale front, axe in one hand and spear in the other.", hook: "You served under Overlord Krom'gar and saw what kind of orc he is." },
  { id: "warsong-offensive", faction: "horde", region: "Northrend", name: "Warsong Offensive Veteran", background: "Soldier", renown: "Orgrimmar",
    summary: "You fought the Scourge in Northrend under Garrosh, before he wore the warchief's mantle.", hook: "Garrosh saved your life once. You owe him, and you'll find out what that costs." },
  { id: "korkron-recruit", faction: "horde", region: "Orgrimmar", name: "Kor'kron Recruit", background: "Soldier", renown: "Orgrimmar",
    summary: "You were chosen for the warchief's elite guard and drilled under General Nazgrim.", hook: "When the Iron Vigil falls, your orders will test everything." },
  { id: "burning-blade-penitent", faction: "horde", region: "Durotar", name: "Burning Blade Penitent", background: "Criminal", renown: "Orgrimmar",
    summary: "Your clan once followed the demon-worshipping Burning Blade, and you're trying to prove you left it behind.", hook: "The cultists in Skull Rock whisper about the Elder Crone. They think you're still one of them." },
  { id: "sepulcher-deathstalker", faction: "horde", region: "Silverpine Forest", name: "Deathstalker of the Sepulcher", background: "Criminal", renown: "Undercity",
    summary: "You hunt Sylvanas's enemies in the dark pines of Silverpine.", hook: "Sylvanas sent you to watch the new warchief, and to report back." },
  { id: "royal-apothecary", faction: "horde", region: "The Undercity", name: "Royal Apothecary Assistant", background: "Sage", renown: "Undercity",
    summary: "You mixed reagents in the Apothecarium's green-lit vaults. Some of your work frightens even you.", hook: "A colleague of yours is the plague-scholar held in the Scarlet Monastery." },
  { id: "brill-revenant", faction: "horde", region: "Tirisfal Glades", name: "Revenant of Brill", background: "Farmer", renown: "Undercity",
    summary: "You died a farmer in Tirisfal and woke up a Forsaken, still tending the same blighted fields.", hook: "The Scarlet Crusade burned your old farmhouse twice: once when you lived there, once after." },
  { id: "silvermoon-ward", faction: "horde", region: "Eversong Woods", name: "Ward of Silvermoon", background: "Noble", renown: "Silvermoon City",
    summary: "You grew up among Silvermoon's magisters, trained to serve Quel'Thalas.", hook: "Your house sent you to Orgrimmar to learn what kind of warchief Garrosh will be." },
  { id: "ratchet-runner", faction: "horde", region: "The Barrens coast", name: "Ratchet Dock Runner", background: "Merchant", renown: "Bilgewater Cartel",
    summary: "You ran deals, cargo and occasionally explosives on Ratchet's docks.", hook: "The first raided caravan was carrying your goods. You want your money back." },
  { id: "brackenwall-scout", faction: "horde", region: "Dustwallow Marsh", name: "Brackenwall Scout", background: "Guide", renown: "Orgrimmar",
    summary: "You scouted the swamps near Theramore and know the marsh's worst places.", hook: "You've seen a huge black shadow cross the moon over Dustwallow. Nobody believed you." },
  { id: "huojin-pandaren", faction: "horde", region: "The Wandering Isle", name: "Huojin Wanderer", background: "Wayfarer", renown: "Huojin Pandaren",
    summary: "You chose bold action over waiting, and followed that choice to the Horde.", hook: "You wander, brew and fight. The Horde's new warchief worries your old masters." },
  { id: "vuldun-caravan", faction: "horde", region: "Vol'dun", name: "Vulpera Caravaneer", background: "Merchant", renown: "Vulpera",
    summary: "Your caravan crossed deserts that would kill most travelers, and you never lost a cart.", hook: "Your caravan was hired to haul strange obsidian out of Silithus." },
  // Alliance
  { id: "westfall-farmhand", faction: "alliance", region: "Westfall", name: "Westfall Farmhand", background: "Farmer", renown: "Stormwind",
    summary: "You worked the golden fields of Westfall until the raids started.", hook: "You saw the \"Horde\" raiders up close. They spoke Common and wore red bandanas." },
  { id: "stonemason-child", faction: "alliance", region: "Stormwind", name: "Stonemason's Child", background: "Artisan", renown: "Stormwind",
    summary: "Your parent helped rebuild Stormwind and was never paid by the House of Nobles.", hook: "You understand why the Defias turned. You know some of them by name." },
  { id: "stormwind-watch", faction: "alliance", region: "Stormwind", name: "Stormwind City Watch", background: "Guard", renown: "Stormwind",
    summary: "You kept the peace in the Trade District and the Old Town.", hook: "You were in Marshal Windsor's escort when the worgen took him." },
  { id: "northshire-novice", faction: "alliance", region: "Elwynn Forest", name: "Northshire Novice", background: "Acolyte", renown: "Stormwind",
    summary: "You studied the Light at Northshire Abbey, ringed by peaceful vineyards.", hook: "A priest you trusted at Northshire whispers about Lady Prestor's influence." },
  { id: "explorers-league", faction: "alliance", region: "Ironforge", name: "Explorers' League Delver", background: "Sage", renown: "Ironforge",
    summary: "You dig for titan relics and lost history for the Explorers' League.", hook: "Ironforge sent you to find out what's coming out of Silithus." },
  { id: "aerie-peak", faction: "alliance", region: "The Hinterlands", name: "Wildhammer Gryphon Rider", background: "Guide", renown: "Wildhammer Clan",
    summary: "You flew with the Wildhammer from Aerie Peak, where the sky is the only road.", hook: "Your gryphon can carry messages faster than any courier in the war." },
  { id: "dark-iron-defector", faction: "alliance", region: "Searing Gorge", name: "Dark Iron Defector", background: "Artisan", renown: "Dark Iron Clan",
    summary: "You walked away from Blackrock Mountain's forges and its fire-worshipping masters.", hook: "You recognize Twilight's Hammer sigils. You've seen them before." },
  { id: "gnomeregan-exile", faction: "alliance", region: "Dun Morogh", name: "Gnomeregan Exile", background: "Artisan", renown: "Gnomeregan",
    summary: "You fled your irradiated city and have been tinkering in Ironforge's spare rooms ever since.", hook: "Your inventions keep ending up in goblin hands. Someone is buying them." },
  { id: "mechagon-tinker", faction: "alliance", region: "Mechagon", name: "Mechagon Tinker", background: "Artisan", renown: "Mechagon",
    summary: "You were built to fix things, and you see the whole war as a broken machine.", hook: "You want to understand how a single shard could break an orc." },
  { id: "sentinel-recruit", faction: "alliance", region: "Ashenvale", name: "Silverwing Sentinel Recruit", background: "Soldier", renown: "Darnassus",
    summary: "You guard Ashenvale's ancient trees against Warsong axes.", hook: "Shandris Feathermoon trusts you, and wants proof of who's really attacking." },
  { id: "exodar-acolyte", faction: "alliance", region: "Azuremyst Isle", name: "Exodar Acolyte", background: "Acolyte", renown: "The Exodar",
    summary: "You served the Light aboard the crashed Exodar, among exiles who have run from the Legion for millennia.", hook: "Your people can sense fel and shadow magic, and you sense something old and hungry behind this war." },
  { id: "gilnean-refugee", faction: "alliance", region: "Gilneas", name: "Gilnean Refugee", background: "Wayfarer", renown: "Gilneas",
    summary: "You fled Gilneas with the curse in your blood and learned to master it.", hook: "Shadowfang Keep was a Gilnean noble's home. You know its secret doors." },
  { id: "kul-tiran-sailor", faction: "alliance", region: "Kul Tiras", name: "Kul Tiran Sailor", background: "Sailor", renown: "Kul Tiras",
    summary: "You crewed Proudmoore ships across the Great Sea.", hook: "Lieutenant Benedict at Tiragarde Keep is your old shipmate." },
  { id: "theramore-guard", faction: "alliance", region: "Dustwallow Marsh", name: "Theramore Guard", background: "Guard", renown: "Theramore",
    summary: "You served Jaina Proudmoore in the one Alliance city that wants peace with the Horde.", hook: "Jaina sent you quietly to keep peace alive. You'll be there when Theramore falls." },
  { id: "tushui-pandaren", faction: "alliance", region: "The Wandering Isle", name: "Tushui Disciple", background: "Acolyte", renown: "Tushui Pandaren",
    summary: "You chose discipline and patience, and followed that path to the Alliance.", hook: "You believe the Horde and Alliance can find balance. This campaign will test that." },
  // Neutral
  { id: "argent-dawn", faction: "neutral", region: "Eastern Plaguelands", name: "Argent Dawn Initiate", background: "Soldier", renown: "Argent Dawn",
    summary: "You took the Argent Dawn's oath: the Scourge first, faction second.", hook: "Plague grain in Shadowfang Keep's cellar is your first real lead." },
  { id: "kirin-tor", faction: "neutral", region: "Dalaran", name: "Kirin Tor Apprentice", background: "Sage", renown: "The Kirin Tor",
    summary: "You studied under the Kirin Tor and came to Kalimdor to observe the war.", hook: "Rhonin wants a report on what's charging the Horde's new weapons." },
  { id: "cenarion-scout", faction: "neutral", region: "Silithus", name: "Cenarion Hold Scout", background: "Guide", renown: "Cenarion Circle",
    summary: "You watched the Scarab Wall from Cenarion Hold and counted the cultists coming and going.", hook: "You've seen obsidian dug from the Twilight camps and shipped north." },
  { id: "moonglade-druid", faction: "neutral", region: "Moonglade", name: "Druid of Moonglade", background: "Hermit", renown: "Cenarion Circle",
    summary: "You learned the old ways in Moonglade, where Horde and Alliance druids study side by side.", hook: "The druids of Thal'darah Grove were your students." },
  { id: "steamwheedle-agent", faction: "neutral", region: "Gadgetzan or Booty Bay", name: "Steamwheedle Agent", background: "Charlatan", renown: "Steamwheedle Cartel",
    summary: "You smooth deals for the neutral goblin cartel and sell to everyone.", hook: "Your cartel sold the tabards. You found out who bought them." },
  { id: "darkmoon-faire", faction: "neutral", region: "Darkmoon Faire", name: "Darkmoon Faire Performer", background: "Entertainer", renown: "Darkmoon Faire",
    summary: "You toured every capital with the Faire, entertaining Horde and Alliance alike.", hook: "You overheard two very different nobles use the same strange phrase." },
  { id: "forbidden-reach", faction: "neutral", region: "The Forbidden Reach", name: "Awakened Dracthyr", background: "Hermit", renown: "Dracthyr",
    summary: "You woke from a long magical sleep into a world that forgot your kind existed.", hook: "You sense the black dragonflight's hand in this war." },
  { id: "khaz-algar", faction: "neutral", region: "Khaz Algar", name: "Awakened Earthen", background: "Artisan", renown: "Earthen",
    summary: "You were shaped by the titans and only recently woke to find your purpose.", hook: "The titans built Ahn'Qiraj as a prison. You were built to remember such things." },
  { id: "harandar", faction: "neutral", region: "Harandar", name: "Haranir Wanderer", background: "Wayfarer", renown: "Haranir",
    summary: "You left Harandar to see the wider world, and found it at war.", hook: "Chromie appears in your dreams, and insists this timeline is fragile." },
];

/* Personal ties to the story, from the campaign's party-building section. */
export const STORY_TIES = [
  "You fought under Garrosh in the Warsong Offensive in Northrend, and he once saved your life.",
  "You are a Kor'kron recruit under General Nazgrim.",
  "Cairne Bloodhoof once judged a dispute in your favor, and you owe the Bloodhoof clan a debt.",
  "\"Alliance\" raiders burned your family's farm near the Crossroads, and you want revenge more than truth.",
  "You are a Forsaken deathstalker that Sylvanas sent to watch the new warchief.",
  "You are a Darkspear shadow hunter who keeps dreaming of a black eye opening in the sand.",
  "You are a goblin trader whose caravan was the first one hit on the Southfury.",
  "Your clan once followed the Burning Blade, and you are trying to prove you've left it behind.",
  "You were in Marshal Windsor's escort when he was captured (Alliance).",
  "You are an Argent Dawn or Kirin Tor agent investigating the raids.",
  "You served in Gryan Stoutmantle's Westfall militia and saw Defias in Horde tabards (Alliance).",
  "Jaina Proudmoore sent you quietly to keep peace alive (Alliance).",
];

export const LOCATIONS = [
  "Durotar", "Orgrimmar", "Razor Hill", "Valley of Trials", "Sen'jin Village", "Echo Isles", "Mulgore", "Thunder Bluff", "Bloodhoof Village",
  "The Barrens", "The Crossroads", "Ratchet", "Stonetalon Mountains", "Ashenvale", "Splintertree Post", "Feralas", "Thousand Needles",
  "Dustwallow Marsh", "Brackenwall Village", "Theramore Isle", "Tanaris", "Gadgetzan", "Silithus", "Cenarion Hold", "Moonglade",
  "Teldrassil", "Darnassus", "Darkshore", "Azuremyst Isle", "The Exodar", "Elwynn Forest", "Northshire", "Goldshire", "Stormwind City",
  "Westfall", "Sentinel Hill", "Redridge Mountains", "Duskwood", "Stranglethorn Vale", "Booty Bay", "Dun Morogh", "Ironforge", "Gnomeregan",
  "Loch Modan", "The Hinterlands", "Aerie Peak", "Searing Gorge", "Tirisfal Glades", "Brill", "The Undercity", "Silverpine Forest",
  "Gilneas", "Eversong Woods", "Silvermoon City", "Kezan", "Kul Tiras", "Boralus", "Mechagon", "The Wandering Isle", "Pandaria",
  "Vol'dun", "The Forbidden Reach", "Khaz Algar", "Harandar", "Northrend", "Draenor (Nagrand)",
];

export const NATIONS = [
  "Orgrimmar", "Darkspear Tribe", "Thunder Bluff", "The Forsaken", "Quel'Thalas", "Bilgewater Cartel", "Steamwheedle Cartel",
  "Stormwind", "Kul Tiras", "Ironforge", "Wildhammer Clan", "Dark Iron Clan", "Gnomeregan", "Mechagon", "Darnassus", "The Exodar",
  "Gilneas", "Theramore", "Huojin Pandaren", "Tushui Pandaren", "Vulpera Caravans", "The Dracthyr", "The Earthen", "Harandar", "Mag'har of Draenor",
];

/* Identity fields from the character note (plus the character's name). */
export const IDENTITY = [
  { key: "name", label: "Character name", hint: "Ex. Grokka Stonefist", required: true },
  { key: "nickname", label: "Nickname", hint: "Ex. Grim" },
  { key: "gender", label: "Gender", hint: "Ex. Woman" },
  { key: "age", label: "Age", hint: "Ex. 28" },
  { key: "height", label: "Height", hint: "Ex. 5'10\"" },
  { key: "birthplace", label: "Place of birth", hint: "Ex. Razor Hill", list: "locations" },
  { key: "nationality", label: "Nationality", hint: "Ex. Orgrimmar", list: "nations" },
  { key: "occupation", label: "Occupation", hint: "Ex. Caravan guard" },
];

/*
 * The questionnaire, in the order of the character note. Each question keeps
 * the note's wording and hint. Questions with "parts" get one box per part.
 */
export const SECTIONS = [
  { id: "looks", icon: "👤", title: "Looks & build", questions: [
    { key: "looks_overall", label: "What stands out most about their overall appearance?", hint: "Describe them as if you caught sight of them across an open field." },
    { key: "looks_build", label: "How would you describe their natural build and frame?", hint: "Describe their build as though you were tailoring a suit or dress for them." },
    { key: "looks_face", label: "What qualities of their face make them memorable?", hint: "Focus on what people recall: eyes, mouth, smile, etc." },
    { key: "looks_move", label: "How do they move?", hint: "Think gait, gestures, etc. Does it change when they're unguarded and when they're observed?" },
    { key: "looks_expression", label: "What is their default facial expression?", hint: "Fill in the blank: They have a resting _____ face.", short: true },
    { key: "looks_posture", label: "What is notable about their posture and the way they carry themselves?", hint: "E.g., is it slouchy, relaxed, military-stiff, etc.? How does it differ when they walk, sit, etc.?" },
    { key: "looks_age", label: "How do age and experience show in their body?", hint: "Compare and contrast a photograph of them at age 5, 10, 20, 30, and 40." },
  ] },
  { id: "style", icon: "👕", title: "Style & dress", questions: [
    { key: "style_overall", label: "How would you sum up their overall style?", hint: "Show someone forming a first impression based on their outfit." },
    { key: "style_outfit", label: "What is their signature or preferred outfit?", hint: "How does it reflect their personality? Think colors, cuts, fabrics, etc.?" },
    { key: "style_accessories", label: "What are their signature accessories?", hint: "Think glasses, canes, pipes, necklaces, etc.? How do their accessories reveal taste, personality, or status?" },
    { key: "style_seasons", label: "How does their style change with the seasons?", hint: "Consider a staple item for each season." },
    { key: "style_reactions", label: "How do other characters react to their style?", hint: "Consider contrasting views from friends versus strangers." },
  ] },
  { id: "speech", icon: "🤌", title: "Speech & mannerisms", questions: [
    { key: "speech_mannerisms", label: "What are their distinguishing mannerisms?", hint: "Think expressions, movements, speech \"tics,\" etc.? Look for small actions that repeat no matter the setting." },
    { key: "speech_voice", label: "How would you describe the sound of their voice?", hint: "Think accent, pitch, tone, rhythm, etc.? How does it complement or contrast with their build?" },
    { key: "speech_style", label: "What is their style of speech?", hint: "E.g., elevated, educated, peppered with slang, etc.? How does vocabulary reveal education, background, personality, etc.?" },
    { key: "speech_humor", label: "What is their sense of humor like?", hint: "Write out a joke they would tell or a situation they'd find funny." },
    { key: "speech_favorite", label: "What is their favorite...", parts: [
      { key: "curse", label: "Curse word?" }, { key: "catchphrase", label: "Catchphrase?" }, { key: "quote", label: "Quote?" },
    ] },
  ] },
  { id: "early", icon: "🌱", title: "Early life & background", questions: [
    { key: "early_where", label: "Where were they born and raised?", hint: "How do they talk about their hometown when asked?" },
    { key: "early_family", label: "What kind of family were they born into?", hint: "Think culture, values, internal dynamics, etc.?" },
    { key: "early_education", label: "What education did they receive?", hint: "How did it affect them? Write a report card for them at the ages of 5, 10, and 15." },
    { key: "early_memory", label: "What is their earliest memory?", hint: "Why do they remember it?" },
    { key: "early_shaped", label: "How did their childhood shape them?", hint: "E.g., did it set them on their current path in any certain ways?" },
  ] },
  { id: "family", icon: "👥", title: "Family & key relationships", questions: [
    { key: "family_immediate", label: "Who are their immediate family members?", hint: "What is their relationship with them?" },
    { key: "family_chosen", label: "Who counts as chosen family?", hint: "Think friends, mentors, etc.?" },
    { key: "family_partner", label: "Who is their significant other?", hint: "How does this affect the decisions they currently make?" },
    { key: "family_rival", label: "Who is their rival or enemy?", hint: "What caused the tension?" },
    { key: "family_past", label: "Who do they think about nowadays in the past tense?", hint: "Why aren't they in this character's vicinity anymore?" },
  ] },
  { id: "personality", icon: "🎭", title: "Personality", questions: [
    { key: "pers_kind", label: "What kind of a person are they?", hint: "E.g., consider the qualities that others name first when describing them." },
    { key: "pers_type", label: "How might their personality be categorized?", hint: "Think Myers-Briggs, Enneagram, extrovert vs. introvert, etc.?" },
    { key: "pers_strengths", label: "What are their greatest strengths?", hint: "Think of skills or virtues others rely on?" },
    { key: "pers_weaknesses", label: "What are their deepest weaknesses and blind spots?", hint: "Including what they may even refuse to admit to themselves. How do these flaws create tension in their life?" },
    { key: "pers_what", label: "What are their...", parts: [
      { key: "peeves", label: "Pet peeves?" }, { key: "hobbies", label: "Hobbies?" }, { key: "routines", label: "Routines?" },
    ] },
    { key: "pers_approach", label: "How do they approach...", parts: [
      { key: "love", label: "Love?" }, { key: "power", label: "Power?" }, { key: "risk", label: "Risk?" }, { key: "conflict", label: "Conflict?" }, { key: "change", label: "Change?" },
    ] },
    { key: "pers_compliment", label: "What compliment do they get the most?", hint: "And what insult or criticism stings the most? Why?", parts: [
      { key: "compliment", label: "Most frequent compliment" }, { key: "insult", label: "The insult or criticism that stings most, and why" },
    ] },
  ] },
  { id: "psychology", icon: "🧠", title: "Psychology", questions: [
    { key: "psy_happiness", label: "What is their idea of perfect happiness?", hint: "List their bucket list at the age of 10, 20, 30, 40, and 50." },
    { key: "psy_triggers", label: "What are their emotional triggers?", hint: "And why are they triggered by it? Draft a therapist’s case note cataloging the triggers they'd observe." },
    { key: "psy_worldview", label: "What is their worldview?", hint: "E.g., “People are basically good,” “Survival comes first,” “Everything comes with a price,” etc. Are these beliefs ever challenged?" },
    { key: "psy_values", label: "What do they value above all else?", hint: "Name the first thing they would rescue from their burning home. What if they could save three things? Five?" },
    { key: "psy_change", label: "What do they most want to change about themselves?", hint: "Have they tried to change it before?" },
    { key: "psy_secrets", label: "What secrets do they keep?", hint: "What are they most afraid of people finding out? And what would change if the secret were exposed?" },
    { key: "psy_conflict", label: "What inner conflict defines them?", hint: "For instance, duty vs. freedom, loyalty vs. ambition, etc. How does this conflict surface in their daily choices?" },
    { key: "psy_remembered", label: "How do they want to be remembered?", hint: "What would they want their tombstone to say?" },
  ] },
  { id: "id", icon: "🧬", title: "Id", questions: [
    { key: "id_goal", label: "What is their greatest goal?", hint: "And how might it change throughout the course of your story?" },
    { key: "id_fear", label: "What is their greatest fear?", hint: "How does this fear guide their choices and relationships?" },
    { key: "id_regret", label: "What is their biggest regret?", hint: "How does this regret shape how they live now?" },
    { key: "id_drives", label: "What drives them?", hint: "Is it unconditional?" },
    { key: "id_desire", label: "What is their greatest desire?", hint: "And what lessons do they need to learn before they can succeed in achieving it?" },
  ] },
];

/* The creator's steps, WoW-style: choose, then customize, then review. */
export const STEPS = [
  { id: "faction", label: "Faction", group: "Choose" },
  { id: "species", label: "Species", group: "Choose" },
  { id: "class", label: "Class", group: "Choose" },
  { id: "origin", label: "Origin", group: "Choose" },
  { id: "level", label: "Level & subclass", group: "Build" },
  { id: "background", label: "Background", group: "Build" },
  { id: "abilities", label: "Ability scores", group: "Build" },
  { id: "spells", label: "Spells", group: "Build" },
  { id: "equipment", label: "Equipment", group: "Build" },
  { id: "identity", label: "Identity", group: "Customize" },
  ...SECTIONS.map((s) => ({ id: s.id, label: s.title, group: "Customize", icon: s.icon })),
  { id: "review", label: "Review & create", group: "Finish" },
];

/*
 * A background for each origin (2024-style): three abilities (the first gets +2 and the second +1 by default),
 * two skills, a tool, an Origin feat and starting gear. Players can change any of it in the builder.
 * Skills use dnd5e's keys: acr ani arc ath dec his ins itm inv med nat prc prf per rel slt ste sur.
 */
export const ORIGIN_BACKGROUNDS = {
  "valley-of-trials":       { abilities: ["str", "con", "dex"], skills: ["ath", "itm"], tool: "Dice Set", feat: "Savage Attacker", gear: "Spear, shortbow and 20 arrows, Valley of Trials tabard, healer's kit, traveler's clothes" },
  "razor-hill-militia":     { abilities: ["str", "wis", "con"], skills: ["ath", "prc"], tool: "Playing Card Set", feat: "Alert", gear: "Spear, light crossbow and 20 bolts, militia horn, lantern, manacles, traveler's clothes" },
  "echo-isles":             { abilities: ["wis", "cha", "int"], skills: ["rel", "nat"], tool: "Herbalism Kit", feat: "Magic Initiate (Druid)", gear: "Ritual mask, loa fetish (holy symbol), herbalism kit, 2 candles, robe" },
  "bloodhoof-village":      { abilities: ["wis", "con", "dex"], skills: ["ani", "sur"], tool: "Leatherworker's Tools", feat: "Tough", gear: "Hunting spear, sling, kodo-hide cloak, bedroll, waterskin" },
  "elder-rise":             { abilities: ["wis", "int", "con"], skills: ["nat", "arc"], tool: "Herbalism Kit", feat: "Magic Initiate (Druid)", gear: "Quarterstaff, carved totem, book of druidic lore, herbalism kit, robe" },
  "grimtotem-exile":        { abilities: ["con", "wis", "str"], skills: ["sur", "ste"], tool: "Cartographer's Tools", feat: "Lucky", gear: "Spear, broken Grimtotem charm, bedroll, traveler's clothes" },
  "crossroads-caravan":     { abilities: ["con", "str", "wis"], skills: ["ath", "ins"], tool: "Land Vehicles", feat: "Alert", gear: "Spear, light crossbow and 20 bolts, signal whistle, caravan ledger, traveler's clothes" },
  "warsong-lumber":         { abilities: ["str", "con", "wis"], skills: ["ath", "sur"], tool: "Carpenter's Tools", feat: "Crafter", gear: "Felling axe (greataxe), carpenter's tools, 50 feet of rope, work clothes" },
  "warsong-offensive":      { abilities: ["con", "str", "wis"], skills: ["ath", "sur"], tool: "Dice Set", feat: "Tough", gear: "Greataxe, fur cloak, frostbite salve (healer's kit), Warsong insignia, traveler's clothes" },
  "korkron-recruit":        { abilities: ["str", "con", "dex"], skills: ["ath", "itm"], tool: "Smith's Tools", feat: "Savage Attacker", gear: "Battleaxe, Kor'kron spaulder, whetstone, manacles, traveler's clothes" },
  "burning-blade-penitent": { abilities: ["dex", "cha", "con"], skills: ["ste", "dec"], tool: "Thieves' Tools", feat: "Alert", gear: "Two daggers, thieves' tools, hooded cloak, scarred Burning Blade token" },
  "sepulcher-deathstalker": { abilities: ["dex", "wis", "int"], skills: ["ste", "inv"], tool: "Poisoner's Kit", feat: "Alert", gear: "Two daggers, light crossbow and 20 bolts, poisoner's kit, dark cloak" },
  "royal-apothecary":       { abilities: ["int", "con", "wis"], skills: ["med", "inv"], tool: "Alchemist's Supplies", feat: "Healer", gear: "Alchemist's supplies, 2 sealed vials, plague mask, apothecary's notes" },
  "brill-revenant":         { abilities: ["con", "str", "wis"], skills: ["ani", "nat"], tool: "Carpenter's Tools", feat: "Tough", gear: "Sickle, shovel, iron pot, worn farm clothes, a family keepsake from before death" },
  "silvermoon-ward":        { abilities: ["cha", "int", "wis"], skills: ["his", "per"], tool: "Calligrapher's Supplies", feat: "Skilled", gear: "Fine clothes, signet ring, scroll of pedigree, arcane lamp", gold: 25 },
  "ratchet-runner":         { abilities: ["cha", "int", "con"], skills: ["per", "ins"], tool: "Navigator's Tools", feat: "Lucky", gear: "Ledger, abacus, waterproof satchel, rocket flare, traveler's clothes" },
  "brackenwall-scout":      { abilities: ["dex", "wis", "con"], skills: ["sur", "ste"], tool: "Cartographer's Tools", feat: "Alert", gear: "Shortbow and 20 arrows, swamp boots, insect-repellent salve, bedroll" },
  "huojin-pandaren":        { abilities: ["str", "wis", "dex"], skills: ["ath", "ins"], tool: "Brewer's Supplies", feat: "Tavern Brawler", gear: "Quarterstaff, brewer's supplies, travel gourd, robe" },
  "vuldun-caravan":         { abilities: ["dex", "cha", "int"], skills: ["per", "sur"], tool: "Cartographer's Tools", feat: "Lucky", gear: "Scimitar, dust scarf, caravan map, trade goods, traveler's clothes" },
  "westfall-farmhand":      { abilities: ["con", "str", "wis"], skills: ["ani", "nat"], tool: "Carpenter's Tools", feat: "Tough", gear: "Pitchfork (spear), sack of grain, iron pot, farm clothes" },
  "stonemason-child":       { abilities: ["str", "int", "con"], skills: ["ins", "his"], tool: "Mason's Tools", feat: "Crafter", gear: "Mason's tools, hammer, Stonemasons' Guild token, work clothes" },
  "stormwind-watch":        { abilities: ["str", "wis", "con"], skills: ["ath", "prc"], tool: "Dice Set", feat: "Alert", gear: "Spear, light crossbow and 20 bolts, watch tabard, lantern, manacles" },
  "northshire-novice":      { abilities: ["wis", "cha", "int"], skills: ["rel", "med"], tool: "Calligrapher's Supplies", feat: "Magic Initiate (Cleric)", gear: "Holy symbol of the Light, prayer book, calligrapher's supplies, robe" },
  "explorers-league":       { abilities: ["int", "dex", "wis"], skills: ["his", "inv"], tool: "Cartographer's Tools", feat: "Skilled", gear: "Rock hammer (light hammer), cartographer's tools, journal, lantern, 50 feet of rope" },
  "aerie-peak":             { abilities: ["dex", "str", "wis"], skills: ["ani", "ath"], tool: "Air Vehicles", feat: "Tough", gear: "Two throwing hammers (light hammers), gryphon harness, goggles, traveler's clothes" },
  "dark-iron-defector":     { abilities: ["con", "str", "int"], skills: ["his", "ins"], tool: "Smith's Tools", feat: "Crafter", gear: "Warhammer, smith's tools, ember-forged amulet, work clothes" },
  "gnomeregan-exile":       { abilities: ["int", "dex", "con"], skills: ["arc", "inv"], tool: "Tinker's Tools", feat: "Crafter", gear: "Tinker's tools, oversized wrench (light hammer), scorched goggles, work clothes" },
  "mechagon-tinker":        { abilities: ["int", "con", "dex"], skills: ["arc", "inv"], tool: "Tinker's Tools", feat: "Crafter", gear: "Tinker's tools, spare gears, oil can, work clothes" },
  "sentinel-recruit":       { abilities: ["dex", "wis", "str"], skills: ["ath", "prc"], tool: "Woodcarver's Tools", feat: "Savage Attacker", gear: "Moonglaive (glaive), shortbow and 20 arrows, Sentinel cloak" },
  "exodar-acolyte":         { abilities: ["wis", "int", "cha"], skills: ["rel", "arc"], tool: "Calligrapher's Supplies", feat: "Magic Initiate (Cleric)", gear: "Naaru crystal (holy symbol), prayer book, incense, robe" },
  "gilnean-refugee":        { abilities: ["dex", "con", "wis"], skills: ["ins", "ste"], tool: "Thieves' Tools", feat: "Lucky", gear: "Dagger, tattered Gilnean coat, family locket, bedroll" },
  "kul-tiran-sailor":       { abilities: ["str", "dex", "wis"], skills: ["ath", "prc"], tool: "Navigator's Tools", feat: "Tavern Brawler", gear: "Cutlass (scimitar), navigator's tools, 50 feet of rope, sailor's clothes" },
  "theramore-guard":        { abilities: ["str", "con", "wis"], skills: ["ath", "ins"], tool: "Playing Card Set", feat: "Alert", gear: "Spear, shield, Theramore tabard, lantern, manacles" },
  "tushui-pandaren":        { abilities: ["wis", "dex", "cha"], skills: ["ins", "rel"], tool: "Calligrapher's Supplies", feat: "Healer", gear: "Quarterstaff, calligraphy brushes, prayer beads, robe" },
  "argent-dawn":            { abilities: ["str", "wis", "con"], skills: ["ath", "rel"], tool: "Smith's Tools", feat: "Tough", gear: "Longsword, Argent Dawn tabard, flask of holy water, commission seal" },
  "kirin-tor":              { abilities: ["int", "con", "wis"], skills: ["arc", "his"], tool: "Calligrapher's Supplies", feat: "Magic Initiate (Wizard)", gear: "Quarterstaff, blank spellbook, calligrapher's supplies, violet robe" },
  "cenarion-scout":         { abilities: ["dex", "wis", "con"], skills: ["sur", "nat"], tool: "Cartographer's Tools", feat: "Alert", gear: "Shortbow and 20 arrows, Cenarion cloak, sand goggles, bedroll" },
  "moonglade-druid":        { abilities: ["wis", "con", "cha"], skills: ["nat", "med"], tool: "Herbalism Kit", feat: "Magic Initiate (Druid)", gear: "Quarterstaff, herbalism kit, vial of moonwell water, robe" },
  "steamwheedle-agent":     { abilities: ["cha", "dex", "con"], skills: ["dec", "slt"], tool: "Forgery Kit", feat: "Skilled", gear: "Forgery kit, fine clothes, deck of marked cards, Steamwheedle badge" },
  "darkmoon-faire":         { abilities: ["cha", "dex", "str"], skills: ["acr", "prf"], tool: "Lute", feat: "Musician", gear: "Lute, Darkmoon prize tickets, costume, hand mirror" },
  "forbidden-reach":        { abilities: ["cha", "con", "wis"], skills: ["arc", "ins"], tool: "Herbalism Kit", feat: "Alert", gear: "Scale-patterned cloak, journal of the Reach, herbalism kit, traveler's clothes" },
  "khaz-algar":             { abilities: ["con", "str", "int"], skills: ["his", "ath"], tool: "Mason's Tools", feat: "Tough", gear: "Warhammer, mason's tools, rune-stone of the Earthen, work clothes" },
  "harandar":               { abilities: ["wis", "dex", "con"], skills: ["nat", "sur"], tool: "Herbalism Kit", feat: "Lucky", gear: "Spear, herbalism kit, root-woven satchel, bedroll" },
};

/* For a homemade origin: a background built from its suggested background type. */
export const BACKGROUND_ARCHETYPES = {
  Acolyte:     { abilities: ["wis", "int", "cha"], skills: ["ins", "rel"], tool: "Calligrapher's Supplies", feat: "Magic Initiate (Cleric)", gear: "Holy symbol, prayer book, robe" },
  Artisan:     { abilities: ["str", "int", "dex"], skills: ["inv", "per"], tool: "Smith's Tools", feat: "Crafter", gear: "Artisan's tools, work clothes, guild token" },
  Charlatan:   { abilities: ["cha", "dex", "con"], skills: ["dec", "slt"], tool: "Forgery Kit", feat: "Skilled", gear: "Forgery kit, costume, fine clothes" },
  Criminal:    { abilities: ["dex", "con", "int"], skills: ["slt", "ste"], tool: "Thieves' Tools", feat: "Alert", gear: "Two daggers, thieves' tools, crowbar, dark cloak" },
  Entertainer: { abilities: ["cha", "dex", "str"], skills: ["acr", "prf"], tool: "Lute", feat: "Musician", gear: "Musical instrument, costume, mirror" },
  Farmer:      { abilities: ["con", "str", "wis"], skills: ["ani", "nat"], tool: "Carpenter's Tools", feat: "Tough", gear: "Sickle, iron pot, shovel, work clothes" },
  Guard:       { abilities: ["str", "wis", "int"], skills: ["ath", "prc"], tool: "Dice Set", feat: "Alert", gear: "Spear, light crossbow and 20 bolts, lantern, manacles" },
  Guide:       { abilities: ["dex", "wis", "con"], skills: ["ste", "sur"], tool: "Cartographer's Tools", feat: "Magic Initiate (Druid)", gear: "Shortbow and 20 arrows, bedroll, traveler's clothes" },
  Hermit:      { abilities: ["wis", "con", "cha"], skills: ["med", "rel"], tool: "Herbalism Kit", feat: "Healer", gear: "Quarterstaff, herbalism kit, philosophy book" },
  Merchant:    { abilities: ["cha", "int", "con"], skills: ["ani", "per"], tool: "Navigator's Tools", feat: "Lucky", gear: "Ledger, abacus, traveler's clothes, trade goods" },
  Noble:       { abilities: ["cha", "int", "str"], skills: ["his", "per"], tool: "Dice Set", feat: "Skilled", gear: "Fine clothes, signet ring, scroll of pedigree", gold: 25 },
  Sage:        { abilities: ["int", "wis", "con"], skills: ["arc", "his"], tool: "Calligrapher's Supplies", feat: "Magic Initiate (Wizard)", gear: "Quarterstaff, book of lore, ink and parchment, robe" },
  Sailor:      { abilities: ["str", "dex", "wis"], skills: ["acr", "prc"], tool: "Navigator's Tools", feat: "Tavern Brawler", gear: "Dagger, navigator's tools, 50 feet of rope, sailor's clothes" },
  Scribe:      { abilities: ["int", "dex", "wis"], skills: ["inv", "prc"], tool: "Calligrapher's Supplies", feat: "Skilled", gear: "Calligrapher's supplies, fine clothes, lamp" },
  Soldier:     { abilities: ["str", "con", "dex"], skills: ["ath", "itm"], tool: "Dice Set", feat: "Savage Attacker", gear: "Spear, shortbow and 20 arrows, healer's kit, traveler's clothes" },
  Wayfarer:    { abilities: ["dex", "wis", "cha"], skills: ["ins", "ste"], tool: "Thieves' Tools", feat: "Lucky", gear: "Two daggers, bedroll, traveler's clothes" },
};

/** The background an origin gives (null when there isn't one). origin: an ORIGINS entry or a custom origin. */
export function originBackground(origin) {
  if (!origin) return null;
  const base = ORIGIN_BACKGROUNDS[origin.id] ?? BACKGROUND_ARCHETYPES[origin.background] ?? BACKGROUND_ARCHETYPES.Wayfarer;
  return { ...base, gold: base.gold ?? 15, name: origin.name || "Custom origin", description: origin.summary ?? "", originId: origin.id ?? "custom", type: origin.background ?? "" };
}

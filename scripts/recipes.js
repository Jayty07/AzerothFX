/**
 * Azeroth FX — animation recipes.
 *
 * Every entry is a list of candidates. The first candidate that exists in the
 * Sequencer database wins, so the same list works with the free JB2A module,
 * the JB2A Patreon module, or your own assets registered with Sequencer.
 * A candidate can be a string (database path or file path) or
 * { path, hue } to recolor it with a hue shift (degrees).
 *
 * Paths that stop at a folder (for example "jb2a.sword.melee") let Sequencer
 * pick a random variant inside it.
 *
 * You can override any entry without editing this file: Settings → Azeroth FX →
 * "Recipe overrides (JSON)", e.g.
 *   {"school.fel.projectile": ["jb2a.eldritch_blast.green"], "ranged.gun": "modules/my-fx/shot.webm"}
 */

export const RECIPES = {
  melee: {
    // by dnd5e base weapon identifier
    weapon: {
      greataxe: ["jb2a.greataxe.melee", "jb2a.handaxe.melee"],
      battleaxe: ["jb2a.handaxe.melee", "jb2a.greataxe.melee"],
      handaxe: ["jb2a.handaxe.melee"],
      greatsword: ["jb2a.greatsword.melee", "jb2a.sword.melee"],
      longsword: ["jb2a.sword.melee", "jb2a.greatsword.melee"],
      shortsword: ["jb2a.shortsword.melee", "jb2a.sword.melee"],
      scimitar: ["jb2a.scimitar.melee", "jb2a.sword.melee"],
      rapier: ["jb2a.rapier.melee", "jb2a.dagger.melee"],
      dagger: ["jb2a.dagger.melee"],
      sickle: ["jb2a.dagger.melee"],
      mace: ["jb2a.mace.melee", "jb2a.club.melee"],
      maul: ["jb2a.maul.melee", "jb2a.warhammer.melee"],
      warhammer: ["jb2a.warhammer.melee", "jb2a.maul.melee"],
      lighthammer: ["jb2a.hammer.melee", "jb2a.warhammer.melee"],
      warpick: ["jb2a.warhammer.melee"],
      club: ["jb2a.club.melee", "jb2a.mace.melee"],
      greatclub: ["jb2a.greatclub.melee", "jb2a.club.melee"],
      quarterstaff: ["jb2a.quarterstaff.melee", "jb2a.club.melee"],
      spear: ["jb2a.spear.melee"],
      pike: ["jb2a.spear.melee"],
      lance: ["jb2a.spear.melee"],
      trident: ["jb2a.spear.melee"],
      glaive: ["jb2a.glaive.melee", "jb2a.halberd.melee"],
      // WoW warglaive (Demon Hunter): played as a twin crossing slash
      warglaive: ["jb2a.scimitar.melee", "jb2a.sword.melee", "jb2a.melee_generic.slash"],
      halberd: ["jb2a.halberd.melee", "jb2a.glaive.melee"],
      flail: ["jb2a.flail.melee", "jb2a.mace.melee"],
      morningstar: ["jb2a.flail.melee", "jb2a.mace.melee"],
      whip: ["jb2a.whip.melee", "jb2a.sword.melee"],
    },
    // fallback by damage type
    slashing: ["jb2a.sword.melee", "jb2a.greatsword.melee", "jb2a.melee_generic.slash"],
    bludgeoning: ["jb2a.mace.melee", "jb2a.club.melee", "jb2a.melee_generic.bludgeoning"],
    piercing: ["jb2a.spear.melee", "jb2a.dagger.melee", "jb2a.melee_generic.piercing"],
    unarmed: ["jb2a.unarmed_strike.physical", "jb2a.flurry_of_blows.physical", "jb2a.melee_generic.bludgeoning"],
    flurry: ["jb2a.flurry_of_blows.physical", "jb2a.unarmed_strike.physical"],
    // natural weapons (NPCs, beasts, druid forms)
    bite: ["jb2a.bite"],
    claw: ["jb2a.claws"],
  },

  ranged: {
    bow: ["jb2a.arrow.physical.white", "jb2a.arrow.physical", "jb2a.arrow"],
    crossbow: ["jb2a.bolt.physical.white", "jb2a.bolt.physical", "jb2a.arrow.physical"],
    gun: ["jb2a.bullet.01.orange", "jb2a.bullet", "jb2a.arrow.physical"],
    muzzle: ["jb2a.explosion.side_impact", "jb2a.impact.001.orange", "jb2a.impact.001"],
    sling: ["jb2a.slingshot", "jb2a.bullet"],
    dart: ["jb2a.dart", "jb2a.arrow.physical"],
    thrown: {
      dagger: ["jb2a.dagger.throw", "jb2a.dagger.ranged"],
      handaxe: ["jb2a.handaxe.throw", "jb2a.throwable.throw"],
      javelin: ["jb2a.javelin", "jb2a.spear.throw"],
      spear: ["jb2a.spear.throw", "jb2a.javelin"],
      lighthammer: ["jb2a.hammer.throw", "jb2a.throwable.throw"],
      // Throw Glaive: a spinning blade that flies back to the thrower
      warglaive: ["jb2a.chakram.01.throw", "jb2a.chakram", "jb2a.boomerang", "jb2a.handaxe.throw", "jb2a.throwable.throw"],
      default: ["jb2a.throwable.throw", "jb2a.dagger.throw"],
    },
  },

  impact: {
    physical: ["jb2a.impact.001", "jb2a.impact"],
    crit: ["jb2a.impact.ground_crack", "jb2a.impact.003", "jb2a.impact"],
  },

  // spell schools (WoW elements). projectile = bolt/ray, impact = hit on target,
  // burst = area/save effect on target, cast = circle under the caster
  school: {
    fire: {
      projectile: ["jb2a.fire_bolt.orange", "jb2a.fire_bolt", "jb2a.scorching_ray.01.orange", "jb2a.scorching_ray"],
      impact: ["jb2a.explosion.01.orange", "jb2a.impact.fire", "jb2a.explosion"],
      burst: ["jb2a.fireball.explosion.orange", "jb2a.explosion.01.orange", "jb2a.explosion"],
      cast: ["jb2a.magic_signs.circle.02.evocation.intro.orange", "jb2a.magic_signs.circle.02.evocation"],
    },
    frost: {
      projectile: ["jb2a.ray_of_frost.blue", "jb2a.ray_of_frost", "jb2a.ice_knife", "jb2a.magic_missile.blue"],
      impact: ["jb2a.impact_themed.ice_shard.blue", "jb2a.impact.frost", "jb2a.impact.004.blue", "jb2a.impact"],
      burst: ["jb2a.ice_spikes.radial.burst.white", "jb2a.impact_themed.ice_shard.blue", "jb2a.impact.004.blue"],
      cast: ["jb2a.magic_signs.circle.02.evocation.intro.blue", "jb2a.magic_signs.circle.02.evocation"],
    },
    arcane: {
      projectile: ["jb2a.magic_missile.purple", "jb2a.magic_missile", "jb2a.energy_beam.normal.bluepink"],
      impact: ["jb2a.impact.004.dark_purple", "jb2a.impact.004", "jb2a.impact"],
      burst: ["jb2a.impact.004.dark_purple", "jb2a.explosion.04.blue", "jb2a.impact"],
      cast: ["jb2a.magic_signs.circle.02.abjuration.intro.blue", "jb2a.magic_signs.circle.02.abjuration"],
    },
    shadow: {
      projectile: ["jb2a.eldritch_blast.purple", "jb2a.eldritch_blast", "jb2a.chill_touch.01.purple", "jb2a.chill_touch"],
      impact: ["jb2a.impact.004.dark_purple", "jb2a.toll_the_dead.purple", "jb2a.impact"],
      burst: ["jb2a.toll_the_dead.purple", "jb2a.toll_the_dead", "jb2a.impact.004.dark_purple"],
      cast: ["jb2a.magic_signs.circle.02.necromancy.intro.purple", "jb2a.magic_signs.circle.02.necromancy"],
    },
    void: {
      projectile: ["jb2a.eldritch_blast.dark_purple", "jb2a.eldritch_blast.purple", "jb2a.eldritch_blast"],
      impact: ["jb2a.toll_the_dead.purple", "jb2a.impact.004.dark_purple", "jb2a.impact"],
      burst: ["jb2a.toll_the_dead.purple", "jb2a.impact.004.dark_purple"],
      cast: ["jb2a.magic_signs.circle.02.enchantment.intro.purple", "jb2a.magic_signs.circle.02.enchantment"],
    },
    holy: {
      projectile: ["jb2a.guiding_bolt.01.blueyellow", "jb2a.guiding_bolt", "jb2a.magic_missile.yellow"],
      impact: ["jb2a.sacred_flame.target.yellow", "jb2a.sacred_flame", "jb2a.divine_smite.target.yellowwhite", "jb2a.divine_smite"],
      burst: ["jb2a.divine_smite.target.yellowwhite", "jb2a.sacred_flame", "jb2a.divine_smite"],
      cast: ["jb2a.magic_signs.circle.02.abjuration.intro.yellow", "jb2a.magic_signs.circle.02.abjuration"],
    },
    nature: {
      projectile: ["jb2a.eldritch_blast.green", "jb2a.magic_missile.green", { path: "jb2a.magic_missile", hue: 100 }],
      impact: ["jb2a.impact.004.green", "jb2a.impact.green", { path: "jb2a.impact.004", hue: 100 }],
      burst: ["jb2a.entangle.green", "jb2a.impact.004.green", { path: "jb2a.impact.004", hue: 100 }],
      cast: ["jb2a.magic_signs.circle.02.transmutation.intro.green", "jb2a.magic_signs.circle.02.transmutation"],
    },
    lightning: {
      projectile: ["jb2a.chain_lightning.primary.blue", "jb2a.witch_bolt.blue", "jb2a.lightning_bolt.narrow.blue", "jb2a.lightning_bolt"],
      impact: ["jb2a.static_electricity.01.blue", "jb2a.impact.004.blue", "jb2a.impact"],
      burst: ["jb2a.static_electricity.01.blue", "jb2a.lightning_strike", "jb2a.impact.004.blue"],
      cast: ["jb2a.magic_signs.circle.02.evocation.intro.blue", "jb2a.magic_signs.circle.02.evocation"],
    },
    // Warlock destruction, Demon Hunter
    fel: {
      projectile: ["jb2a.eldritch_blast.green", "jb2a.fire_bolt.green", { path: "jb2a.fire_bolt.orange", hue: 100 }, { path: "jb2a.eldritch_blast", hue: 230 }],
      impact: ["jb2a.explosion.01.green", "jb2a.impact.004.green", { path: "jb2a.explosion.01.orange", hue: 100 }],
      burst: ["jb2a.explosion.01.green", { path: "jb2a.explosion.01.orange", hue: 100 }, "jb2a.impact.004.green"],
      cast: ["jb2a.magic_signs.circle.02.conjuration.intro.green", { path: "jb2a.magic_signs.circle.02.conjuration", hue: 100 }],
    },
    // Death Knight unholy, plague
    unholy: {
      projectile: ["jb2a.chill_touch.01.green", { path: "jb2a.chill_touch", hue: 100 }, "jb2a.eldritch_blast.green"],
      impact: ["jb2a.toll_the_dead.green", "jb2a.impact.004.green", { path: "jb2a.toll_the_dead", hue: 100 }],
      burst: ["jb2a.toll_the_dead.green", { path: "jb2a.toll_the_dead", hue: 100 }],
      cast: ["jb2a.magic_signs.circle.02.necromancy.intro.green", "jb2a.magic_signs.circle.02.necromancy"],
    },
    // Druid Moonfire, Balance
    lunar: {
      projectile: ["jb2a.guiding_bolt.02.blue", "jb2a.magic_missile.blue", "jb2a.guiding_bolt"],
      impact: ["jb2a.moonbeam.01.intro.blue", "jb2a.moonbeam", "jb2a.impact.004.blue"],
      burst: ["jb2a.moonbeam.01.intro.blue", "jb2a.moonbeam"],
      cast: ["jb2a.magic_signs.circle.02.divination.intro.blue", "jb2a.magic_signs.circle.02.divination"],
    },
    // Monk chi
    chi: {
      projectile: ["jb2a.energy_strands.range.standard.blue", "jb2a.magic_missile.blue", { path: "jb2a.magic_missile", hue: 160 }],
      impact: ["jb2a.impact.004.blue", "jb2a.impact"],
      burst: ["jb2a.impact.004.blue", "jb2a.impact"],
      cast: ["jb2a.magic_signs.circle.02.abjuration.intro.blue"],
    },
    // Evoker (bronze and red flights)
    draconic: {
      projectile: ["jb2a.fire_bolt.orange", "jb2a.breath_weapons.fire.line.orange", "jb2a.fire_bolt"],
      impact: ["jb2a.explosion.01.yellow", "jb2a.explosion.01.orange", "jb2a.explosion"],
      burst: ["jb2a.breath_weapons.fire.cone.orange", "jb2a.explosion.01.orange"],
      cast: ["jb2a.magic_signs.circle.02.evocation.intro.yellow", "jb2a.magic_signs.circle.02.evocation"],
    },
  },

  heal: {
    holy: ["jb2a.healing_generic.200px.yellow", "jb2a.healing_generic", "jb2a.cure_wounds.400px.blue", "jb2a.cure_wounds"],
    nature: ["jb2a.healing_generic.200px.green", "jb2a.cure_wounds.400px.green", "jb2a.healing_generic"],
    tidal: ["jb2a.healing_generic.200px.blue", "jb2a.cure_wounds.400px.blue", "jb2a.healing_generic"],
    mist: ["jb2a.healing_generic.200px.blue", { path: "jb2a.healing_generic", hue: 140 }, "jb2a.healing_generic"],
    dream: ["jb2a.healing_generic.200px.green", "jb2a.healing_generic"],
    shadow: ["jb2a.healing_generic.200px.purple", { path: "jb2a.healing_generic", hue: 240 }, "jb2a.healing_generic"],
  },

  // a shield or buff on the caster (Demon Spikes, Divine Shield, Ice Barrier)
  aura: {
    fel: ["jb2a.shield.01.complete.green", { path: "jb2a.shield", hue: 100 }],
    holy: ["jb2a.shield.01.complete.yellow", "jb2a.shield"],
    frost: ["jb2a.shield.01.complete.blue", "jb2a.shield"],
    generic: ["jb2a.shield"],
  },
};

/** dnd5e damage type → default WoW element */
export const DAMAGE_SCHOOL = {
  fire: "fire",
  cold: "frost",
  force: "arcane",
  lightning: "lightning",
  thunder: "lightning",
  acid: "nature",
  poison: "nature",
  necrotic: "shadow",
  radiant: "holy",
  psychic: "void",
};

/** dnd5e spell school → element when a spell deals no damage */
export const SPELL_SCHOOL = {
  evo: "arcane", abj: "holy", nec: "shadow", con: "arcane", div: "holy", enc: "void", ill: "arcane", trs: "nature",
};

/**
 * The 13 WoW classes from D&D: World of Warcraft, plus a Shadow Priest variant.
 * schoolMap: remaps a damage type's element for this class.
 * heal: the healing style. meleeExtra: an element flash added to melee hits.
 * meleeHue: hue shift on melee swings. crit: what a critical hit adds.
 */
export const PROFILES = {
  generic: { label: "Generic (no class theme)", heal: "holy" },
  warrior: { label: "Warrior", heal: "holy", crit: "shake" },
  paladin: { label: "Paladin", heal: "holy", meleeExtra: "holy", schoolMap: { radiant: "holy", fire: "holy" }, crit: "holy" },
  hunter: { label: "Hunter", heal: "nature", schoolMap: { "*": "nature", fire: "fire", cold: "frost" } },
  rogue: { label: "Rogue", heal: "holy", schoolMap: { poison: "nature" }, crit: "double" },
  priest: { label: "Priest", heal: "holy", schoolMap: { radiant: "holy", necrotic: "shadow", psychic: "void" } },
  shadowPriest: { label: "Priest (Shadow)", heal: "shadow", schoolMap: { radiant: "void", necrotic: "void", psychic: "void" } },
  shaman: { label: "Shaman", heal: "tidal", meleeExtra: "lightning", schoolMap: { thunder: "lightning", lightning: "lightning", acid: "nature", poison: "nature", force: "lightning" } },
  mage: { label: "Mage", heal: "holy", schoolMap: { force: "arcane", cold: "frost" } },
  warlock: { label: "Warlock", heal: "shadow", schoolMap: { fire: "fel", force: "shadow", necrotic: "shadow", psychic: "shadow" } },
  monk: { label: "Monk", heal: "mist", schoolMap: { force: "chi", radiant: "chi" }, unarmed: "flurry" },
  druid: { label: "Druid", heal: "nature", schoolMap: { radiant: "lunar", force: "lunar", thunder: "nature", acid: "nature", poison: "nature" } },
  deathKnight: { label: "Death Knight", heal: "shadow", meleeExtra: "frost", schoolMap: { cold: "frost", necrotic: "unholy", force: "frost" }, crit: "shake" },
  demonHunter: { label: "Demon Hunter", heal: "shadow", meleeExtra: "fel", meleeHue: 100, schoolMap: { "*": "fel" }, crit: "fel" },
  evoker: { label: "Evoker (Dracthyr)", heal: "dream", schoolMap: { fire: "draconic", force: "draconic", radiant: "draconic" } },
};

/** dnd5e base class identifier → WoW class (subclass rules in classify.js win) */
export const BASE_CLASS = {
  barbarian: "warrior",
  fighter: "warrior",
  paladin: "paladin",
  ranger: "hunter",
  rogue: "rogue",
  cleric: "priest",
  wizard: "mage",
  sorcerer: "mage",
  warlock: "warlock",
  druid: "druid",
  monk: "monk",
  bard: "generic",
  artificer: "generic",
};

/** Named WoW abilities and the book's new spells → element or special handling */
export const NAMED = [
  { match: /moonfire/i, school: "lunar" },
  { match: /rune ?strike/i, school: "frost" },
  { match: /demon spikes/i, aura: "fel" },
  { match: /divine shield|bubble/i, aura: "holy" },
  { match: /ice barrier|ice block/i, aura: "frost" },
  { match: /shadow ?bolt|shadow word/i, school: "shadow" },
  { match: /frost ?bolt|frost nova|blizzard|ice lance/i, school: "frost" },
  { match: /chaos bolt|fel|immolat|incinerat|hellfire/i, school: "fel" },
  { match: /mind (blast|flay|spike)|void/i, school: "void" },
  { match: /chain lightning|lightning bolt|lava|earth shock/i, school: "lightning" },
  { match: /smite|holy|judgment|consecrat|light of/i, school: "holy" },
  { match: /death coil|plague|unholy/i, school: "unholy" },
  { match: /arcane/i, school: "arcane" },
  { match: /pyroblast|fireball|scorch/i, school: "fire" },
  { match: /flurry/i, melee: "flurry" },
  { match: /chaos strike|annihilation|blade dance|death sweep|soul cleave/i, melee: "warglaive" },
];

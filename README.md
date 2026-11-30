# Azeroth FX: WoW Class Animations for D&D 5e

Sequencer animations and sounds for every melee swing, bow shot, gunshot, spell and heal in the dnd5e system, themed to the 13 World of Warcraft classes in *D&D: World of Warcraft*. Built for the Honor's End campaign.

**Requires:** Foundry VTT v13 or v14 · dnd5e 4.0 or later · [Sequencer](https://foundryvtt.com/packages/sequencer)
**Recommended:** JB2A (the free `JB2A_DnD5e` module, or `jb2a_patreon` for more colors)

## Also in this repository

**[Azeroth Combat](combat/README.md)**: a WoW action bar and spellbook (including Dodge, Dash, Disengage and the other standard actions), ready stances, aimed targeting with Confirm/Cancel, automatic attack, save and damage resolution, and reaction prompts. Manifest: `https://raw.githubusercontent.com/Jayty07/AzerothFX/main/combat/module.json`

**[Azeroth Book Importer](importer/README.md)**: paste text from a book you own (the D&D Beyond reader, a PDF) and get working dnd5e spells, creatures, magic items, feats, features and lore journals. Manifest: `https://raw.githubusercontent.com/Jayty07/AzerothFX/main/importer/module.json`

**[Azeroth Character Creator](character-creator/README.md)**: a WoW-style character creator for the same campaign. Its class step plays an Azeroth FX showcase of each class. Manifest: `https://raw.githubusercontent.com/Jayty07/AzerothFX/main/character-creator/module.json`

## Install on the Forge (or any Foundry host)

Foundry installs modules from a manifest URL, so the module needs a public home. GitHub is free:

1. This repository is the module's home: https://github.com/Jayty07/AzerothFX
2. The installable package, `azeroth-fx.zip`, lives in this repository next to `module.json`, so Foundry can install straight from the `main` branch. When you change the code, bump `version` in `module.json`, rebuild the zip (`zip -r azeroth-fx.zip module.json scripts lang README.md`), and push both. (Publishing GitHub releases also works; the workflow in `.github/workflows/release.yml` builds release assets.)
3. On the Forge, open your game's **Setup** screen → **Add-on Modules** → **Install Module**, paste `https://raw.githubusercontent.com/Jayty07/AzerothFX/main/module.json` in the Manifest URL box, and install.
4. Install **Sequencer** and **JB2A** the same way (search for them in the list), then enable all three in your world.

## How it works

| What happens in dnd5e | What plays |
| --- | --- |
| A melee weapon attack is rolled | A swing animation for that weapon (greataxe, sword, mace, dagger...), from attacker to target; impact and hit sound on a hit; a miss whoosh on a miss |
| A bow or crossbow attack | Arrow or bolt projectile, release sound, impact on hit |
| A gun attack (musket, pistol, rifle, "boomstick", or the firearm property) | Muzzle flash, bullet, gunshot, impact |
| A thrown weapon (dagger, handaxe, javelin) | The weapon flying to the target |
| A warglaive (an item named Warglaive, Twinblades or Azzinoth; Chaos Strike, Blade Dance, Soul Cleave) | A twin crossing slash, fel-tinted for Demon Hunters |
| Throw Glaive (or a thrown warglaive) | A spinning glaive that flies to the target and back to the thrower |
| A spell attack | Cast circle, then a bolt in the spell's element (fire, frost, arcane, shadow, holy, nature, lightning, fel, void, unholy, lunar, chi, draconic) |
| A saving-throw spell | A burst on each target |
| A healing activity | A heal in the caster's class style |
| A natural weapon (bite, claw) | Bite or claw animation |

Hits and misses are judged against the target's AC, so missed projectiles fly past. Critical hits add class flavor.

Target tokens first (press T over a token). Without a target, melee plays on the attacker and spells play a burst on the caster.

## The 13 WoW classes

The module reads each character's class and subclass and picks a theme. The *D&D: World of Warcraft* subclasses are detected by name:

| WoW class | Detected from | Theme |
| --- | --- | --- |
| Warrior | Fighter, Barbarian | Heavy impacts; screen shake on crits |
| Paladin | Paladin, Oath of the Holy | Holy flash on melee hits; holy spells |
| Death Knight | Paladin: Oath of the Ebon Blade | Frost flash on melee hits; frost and unholy spells; shake on crits |
| Hunter | Ranger | Nature magic; arrows and guns |
| Demon Hunter | Ranger: Demon Hunter | Fel-green swings and fel bursts; all magic becomes fel |
| Rogue | Rogue, Swashbuckler | Double slash on crits |
| Priest | Cleric, Discipline Domain | Holy spells and heals |
| Shadow Priest | Cleric: Shadow Domain | Void spells and heals |
| Shaman | Barbarian: Path of the Elements | Lightning flash on melee hits; lightning and nature; tidal heals |
| Mage | Wizard, Sorcerer | Arcane, fire and frost |
| Warlock | Warlock | Shadow bolts; fire becomes fel |
| Monk | Monk, Warrior of Mystic Brews | Flurry unarmed strikes; chi; mist heals |
| Druid | Druid | Lunar (Moonfire) and nature; nature heals |
| Evoker | Sorcerer: Draconic Sorcery, dracthyr only | Draconic fire; dream heals |

NPCs without classes are guessed from their names (Kor'kron, Twilight, Grimtotem, Sentinel...) or fall back to their damage types.

**To choose a theme by hand** (for class skins, or NPCs): right-click a token and click the wand button on the left of the token HUD.

Named abilities get special treatment too: Moonfire, Rune Strike, Demon Spikes, Divine Shield, Shadow Bolt, Frostbolt, Chaos Bolt, Mind Blast, Chain Lightning, Smite, Death Coil, Pyroblast and more. See `NAMED` in `scripts/recipes.js`.

## Status auras

Every status effect a token can be given gets an aura while it's active. That covers the conditions on the token HUD plus any statuses other modules add.

- **With [Token Magic FX](https://foundryvtt.com/packages/tokenmagic) active:** animated token filters, for example:

  | Status | Effect |
  | --- | --- |
  | Burning | Fire wreath |
  | Stunned, Paralyzed | Crackling electricity |
  | Poisoned | Green toxic aura with fumes |
  | Diseased | Sickly fumes |
  | Petrified | Turns gray stone |
  | Invisible, Ethereal | Ghostly and translucent |
  | Frightened | Trembles in a purple glow |
  | Charmed | Pink swirling aura |
  | Restrained, Grappled | Heavy outline |
  | Unconscious, Dead | Drained and gray |
  | Blinded, Cursed, Hiding | Creeping darkness |
  | Flying, Hovering | Floating drop shadow |
  | Dodging, Dashing, Concentrating, Marked... | Their own glow or outline |

- **With JB2A:** an animated marker is added on top for some statuses: hearts (Charmed), chains (Grappled and Restrained), a poison cloud, stun stars, sleep, a Hunter's Mark (Marked), concentration runes, flames and more.
- **Without Token Magic FX:** each status gets a colored halo that pulses under the token, so nothing is left out.

Statuses with no preset get a generated color. Bookkeeping statuses (encumbrance, cover, dehydration) start switched off.

**To restyle them:** open **Configure Settings → Azeroth FX → Customize status auras**. Each status has its own on/off switch, style (17 to choose from), color and marker switch. The eye button toggles that status on your selected token so you can preview it.

The **Status auras** setting chooses Automatic, Token Magic FX, Built-in halo or Off. Filters and markers are saved on the tokens by the GM's client, so everyone sees the same thing.

## Sounds

Every attack has a sound out of the box: a swing or release, then the hit (by damage type) or a miss, then a crit sting. Spells play their element (fire, frost, fel, holy, void and the rest) and heals play a chime. The 26 built-in sounds were synthesized for this module (`tools/make_sounds.py`), so they're original and free to use.

In **Configure Settings → Azeroth FX** each sound category has a file picker, set to its built-in sound. Replace any of them with a file from your Forge asset library or a Sequencer database path from a sound library, or clear the box for silence. Use sounds you have the rights to; don't rip audio from the game.

Sounds still play when Sequencer is off, or when the attacker has no token on the scene; only the animations need Sequencer.

## Swapping animations

Every animation is a list of candidates in `scripts/recipes.js`. The first one that exists in your Sequencer database is used, so the same module works with free JB2A, Patreon JB2A, or your own files.

To change one without editing code, use the **Recipe overrides (JSON)** setting:

```json
{"school.fel.projectile": "jb2a.eldritch_blast.green", "ranged.gun": "modules/my-fx/rifle-shot.webm"}
```

Use the **Sequencer Database Viewer** (in Sequencer's toolbar) to browse the paths you have.

## Class showcase

`game.modules.get("azeroth-fx").api.showcase(beats, { local: true })` plays a short sequence of class moves in the middle of the current view, with no tokens needed, for this user only. The Azeroth Character Creator uses it for its **Watch on the battlefield** button. A beat looks like `{ style: "projectile", school: "fel" }`; see the comment above `showcase` in `scripts/play.js`.

## Testing

Select your token, target another, and run this in a script macro:

```js
const fx = game.modules.get("azeroth-fx").api;
await fx.test("fel");            // any element: fire, frost, arcane, shadow, void, holy, nature, lightning, fel, unholy, lunar, chi, draconic
await fx.test("melee:greataxe"); // any weapon key in recipes.js
await fx.test("ranged:gun");     // bow, crossbow, gun, sling, dart
await fx.test("heal:mist");      // holy, nature, tidal, mist, dream, shadow
await fx.test("aura:holy");
```

Turn on **Debug logging** in the settings to see, in the browser console (F12), which class and animation were chosen for every roll.

## Compatibility notes

- Listens to `dnd5e.rollAttack` (dnd5e 5 and 6), `dnd5e.rollAttackV2` (dnd5e 4) and `dnd5e.postUseActivity`. If another animation module (such as Automated Animations) is also active, turn one of them off for the same items to avoid double effects.
- Effects play for everyone; they are triggered only on the client that made the roll.

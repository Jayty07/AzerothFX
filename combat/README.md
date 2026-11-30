# Azeroth Combat: WoW Action Bar, Targeting and Automation

A World of Warcraft-style way to fight in dnd5e: click an ability icon, see your character ready the weapon or spell, aim on the map, confirm, and the module rolls and applies everything. Built for the Honor's End campaign.

**Requires:** Foundry VTT v13 or v14 · dnd5e 4.0 or later
**Recommended:** [Azeroth FX](../README.md) (animations, element colors, status auras) with Sequencer and JB2A

**Manifest:** `https://raw.githubusercontent.com/Jayty07/AzerothFX/main/combat/module.json`

## What players see

1. **The action bar** sits at the bottom of the screen for the selected token (or the player's own character). It has tabs for **Actions**, **Weapons**, **Spells** (grouped by level, with slot pips), **Abilities** and **Items**, and every entry is an icon box. Hover an icon for a WoW-style tooltip. Click to use it, or right-click to open the item. Shift+1 … Shift+= use the first twelve slots, and Shift+P opens the Spellbook.
2. **Confirm.** "Cast Fireball?", "Attack with Gorehowl?" or "Use Second Wind?" shows the range, area and cost. Items with several uses ask which one.
3. **Ready stance.** While aiming, the token shows what's coming:
   - melee weapons are held behind the character and follow the mouse; with two weapons, the main hand sits at 45° and the off hand at about 240°;
   - bows and guns point in front, toward the mouse;
   - spells put an aura in the spell's element color around the character.
   Each kind of stance has its own sound.
4. **Targeting.** A banner at the top says what to pick ("Select up to 3 enemies within 120 ft"). The token under the mouse glows and plays a sound.
   - Left-click selects a target; right-click unselects it.
   - Right-click with nothing selected asks whether to exit.
   - Area spells show the shape on the map: click to lock it in place, right-click to unlock.
   - Out-of-range targets are refused, and long range is flagged (disadvantage).
5. **Confirm / Cancel.** A big **Confirm** button at the bottom asks "Confirm targets?". Next to it, **Cancel** asks "Cancel Fireball?" before backing out, and nothing is spent. Escape does the same.
6. **Self-targeted abilities** (Shield, Second Wind, Dodge, Dash...) light up the player's own token and ask "… on yourself?" before anything happens.

## Standard actions (the Actions tab)

| Action | What it does |
| --- | --- |
| Dodge | Until your next turn, attacks against you have disadvantage (applied automatically) |
| Dash | Doubles your speeds for the rest of the turn |
| Disengage | No opportunity attacks against you for the rest of the turn |
| Hide | Rolls Stealth; on 15+ you're marked hidden |
| Search / Study / Influence | Pick the skill, and it's rolled |
| Ready | Type the trigger and response; you're marked as readied until your next turn |
| Help | Target a creature within 5 ft; it gets a "Helped" marker until your next turn |
| Grapple / Shove | Target within 5 ft. The target saves (Str or Dex, whichever is better) against DC 8 + your Str + proficiency. Grappled, prone or pushed 5 ft is applied on a failure |
| Stand Up | Appears while you're prone and removes prone |
| Use an Object | Describe it; it's posted to chat |

The effects from these actions clean themselves up at the right time: Dash and Disengage at the end of your turn, Dodge, Ready and Help at the start of your next one.

## Automation

After targets are confirmed, the module uses the item normally (spell slots, uses, ammo and the dnd5e chat card), then:

- **Attacks.** First a popup asks how to roll: **Advantage**, **Normal** or **Disadvantage**, plus an optional **modifier** (+2, 1d4, -1, with quick buttons for +1d4 Bless and -1d4 Bane). The option the rules suggest is pre-selected, with the reasons listed:
  - the target is Prone, Restrained, Stunned, Paralyzed, Blinded, Unconscious, Invisible or Dodging;
  - the attacker is Poisoned, Frightened, Blinded, Prone, Restrained, Invisible or Hidden;
  - the attacker is being Helped;
  - long range;
  - a ranged attack with an enemy next to the attacker.

  Keys: A / N / D to pick, Enter to attack, Esc to cancel. Cancelling spends nothing. With several targets you can apply one choice to all of them.

  Each attack is then rolled per target and compared with its AC. On a hit, damage is rolled (doubled dice on a crit) and applied. The choice shows in the roll's formula and in the combat log. A Help action is used up by the attack it helps.
- **Saving throws.** Damage is rolled once and each target's owner rolls the save against the DC. A success applies the spell's on-save rule (usually half).
- **Damage and healing activities** are rolled and applied to every target.
- **Buffs and debuffs.** The ability's effects go on the right creatures:
  - attacks: on a hit;
  - saves: on a failed save (or on a success too, when the effect is marked to apply on a save);
  - heals and buffs: on every target, or on yourself.
- **Combat log.** A WoW-style chat card lists the outcomes ("CRITICAL HIT Thrall (24 vs AC 18) for 19 slashing damage").

Damage to creatures a player doesn't own is applied by the GM's client, so a GM must be logged in.

## Buffs and debuffs: how they come off

**Automatically.** The active GM's client removes each effect when it runs out and posts "Bless fades from Thrall" to chat:

| How long it lasts | When it comes off |
| --- | --- |
| Rounds, or minutes/hours in combat ("1 minute" = 10 rounds) | At the start of the turn where its time runs out |
| Minutes or hours out of combat | When world time passes the end (advancing time or a rest that advances time) |
| "Until the end of your turn" | At the end of the caster's current turn |
| "Until the start / end of your next turn" | At that point in the caster's next turn |
| "Until the end of its next turn" | At the end of the affected creature's next turn |
| "Repeat the save at the end of each of its turns" | At the end of each of the creature's turns, its owner rolls the save; a success removes it |
| Concentration | When the caster stops concentrating on that spell (also linked through dnd5e) |
| Turn-based effects when combat ends | When the encounter is deleted |

**By hand.** The buff bar at the top right shows your selected character's effects. Buffs have gold borders and debuffs red; each shows its time left (8r = 8 rounds, 45s, turn, save, conc). Hover for details. **Right-click** an icon (or double-click it) and confirm to remove it. Anyone can cancel their own buffs. Who can remove debuffs is a setting: owners and the GM, or only the GM.

Book abilities imported with the Azeroth Book Importer come with these effects already built from their text.

## Chat theme

The chat log and message box get a World of Warcraft look:
- dark stone frames with gold trim;
- speakers' names in their WoW class color, in [brackets];
- WoW's colors for whispers (pink), emotes (orange) and out-of-character talk (blue);
- gold dice totals, with crits in green and fumbles in red;
- dnd5e chat cards with red-and-gold buttons;
- a dark message box with a gold caret.

It's a per-player setting, **World of Warcraft chat theme**, and it's on by default.

## Reactions and procs

- **When a creature is hit**, its owner is asked whether to react if it has a reaction that fits. Shield adds +5 AC and can turn the hit into a miss. Uncanny Dodge halves the damage. Other "when you are hit" features run against the attacker.
- **When a creature takes damage**, "in response to being damaged" reactions such as Hellish Rebuke are offered.
- **When a creature leaves an enemy's reach** during combat, that enemy's owner is offered an opportunity attack with any melee weapon (reach weapons count). Disengage, teleports and pushes don't trigger it.

Each creature gets one reaction per round. Stunned, paralyzed, unconscious and other incapacitated creatures can't react. Prompts time out after 30 seconds by default.

## Settings

Everything is in **Configure Settings → Azeroth Combat**:

- automation toggles and the GM auto-rolling NPC saves;
- **Ask how to roll each attack**: for player characters (default), for everyone, or off (the suggestion is used without asking);
- **Apply buffs and debuffs automatically**, and **who can remove debuffs by hand**;
- the buff bar and the chat theme (per player);
- reactions, opportunity attacks and the prompt timeout;
- replacing the character sheet with the Spellbook for players;
- the action bar's height above the bottom of the screen, the stance on/off switch, and the weapon icon angle;
- interface volume, and a file picker for each sound (ready stances, hover, select, unselect, place, confirm, cancel, spellbook, click).

Built-in interface sounds are set by default. They were made for this module, so they're free to use. Pick any other file to replace one, or clear its box for silence.

The **book icon** in every actor sheet's header opens the Spellbook.

## API

```js
const api = game.modules.get("azeroth-combat").api;
api.castItem(item);                 // the full click flow for an item
api.takeAction("dodge", actor);     // a standard action
api.openSpellbook(actor);
api.demo(plan, { source, target });  // a hands-off showcase of one move (used by the character creator)
```

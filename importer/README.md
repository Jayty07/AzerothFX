# Azeroth Book Importer

Paste text from a rulebook you own and get working dnd5e documents. It's a free alternative to typing everything in by hand: copy a page from your D&D Beyond reader (or a PDF) and paste it.

**Requires:** Foundry VTT v13 or v14 · dnd5e 4.0 or later
**Recommended:** [Azeroth Combat](../combat/README.md), which aims and resolves everything this creates

**Manifest:** `https://raw.githubusercontent.com/Jayty07/AzerothFX/main/importer/module.json`

## How to use

1. Open the importer from the **Import from book** button at the top of the Items, Actors or Journal sidebar, or from **Configure Settings → Azeroth Book Importer**.
2. In your D&D Beyond reader, select from the first title to the end of what you want and copy it. That can be one spell, a page of spells, a stat block, a magic item, a feat, or a class's features. Then paste it into the box. You can paste many entries at once.
3. Press **Read text**. Each entry appears with what was understood: attack bonus, save and DC, damage dice and types, area, range, reaction trigger, recharge and uses. Fix a name if needed, and untick anything you don't want.
4. Choose where to save it: this world (a "D&D: World of Warcraft" folder with Spells, Creatures, Magic Items, Feats, Features and Lore subfolders) or an unlocked compendium. Then press **Import**.

Importing the same thing again updates it in place, so its links and the copies on character sheets keep working. You can also choose to skip it or make another copy.

## What it understands

| Kind | Recognized by | What you get |
| --- | --- | --- |
| Spells | A name, then "Level 3 Evocation (…)", "Evocation Cantrip", or "3rd-level evocation" | Level, school, casting time (reactions keep their trigger), range, components and materials, duration and concentration, ritual. The activity: a spell attack, a save against your spell DC (half on a success when the text says so), damage or healing, the area, and upcast or cantrip scaling |
| Creatures | A name, then "Medium Humanoid (Orc), …", then AC | Both the 2024 and 2014 stat block layouts: AC, HP and formula, speeds, abilities and save proficiencies, skills, resistances and immunities, senses, languages, CR. Every trait and action: weapon attacks as weapons with their flat to-hit and damage, save abilities with their DC, recharge and X/Day uses, bonus actions, reactions with their trigger, and legendary actions with their costs |
| Magic items | A name, then "Weapon (Longsword), Very Rare (Requires Attunement)" and similar | Type, base weapon or armor (filled in from dnd5e's base item: damage dice, properties, armor value), +N bonus, rarity, attunement, charges and recharge, and any save, damage or healing power |
| Feats | A name, then "Origin Feat" or "General Feat (Prerequisite: …)" | Feat type, prerequisite, uses, activities |
| Subclass and class features | Found automatically at "Level 3: Name" headings. Each is labeled with the subclass or class it belongs to (from headings such as "Oath of the Ebon Blade (Paladin Subclass)" or "Playing a Shaman"), for example "Oath of the Ebon Blade 3" | A feature with that requirement, its uses (including "a number of times equal to your Wisdom modifier"), its reaction trigger, and activities |
| Invocations and similar options | A name, then "Prerequisite: …" | A feature with the prerequisite as its requirement |
| Features and traits | Choose **Class features / species traits** | Split at "Level 3: Name" headings, title lines, or "Name. Text" paragraphs. Each becomes a feature with its requirement (for example "Demon Hunter 3"), uses (including "a number of times equal to your proficiency bonus") and activities |
| Lore | Choose **Lore (journal page)** | A journal entry with the headings and paragraphs kept |

If an item has the same name as one in a compendium you have (the SRD, for example), its image is used.

## Classes, subclasses and level-ups

The importer works out who gets each feature and at what level:

- **Subclasses.** A heading like "Oath of the Ebon Blade (Paladin Subclass)" becomes a real dnd5e subclass item. Each of its features is granted at its level, and its spell table becomes always-prepared spells at each level. The "All" column is granted automatically, and the other columns (Blood, Frost, Unholy, or the specializations) are optional picks. Add the subclass to a character, or level up, and dnd5e grants everything at the right level. Import the spells first (or keep the SRD compendiums available) so the spell table can link them; any missing ones are listed after import.
- **WoW class features on a Player's Handbook class.** Examples are Totems for a Shaman (a Barbarian) at level 3 and Pet Specialization for a Hunter (a Ranger) at level 6. These are tagged with their WoW class, base class and level, and added automatically when a character of that WoW class reaches the level. The WoW class comes from the Azeroth Character Creator, or from Azeroth FX's class theme. You can turn this off with **Add WoW class features on level-up**.
- **Replacements.** When a feature says "This feature replaces the Lay On Hands feature", you're offered the chance to remove the old feature when the new one arrives.
- **Specialization guides.** The book's "Level 1. Choose the following cantrips… Level 3. Choose the Circle of the Stars subclass" guidance is saved for the character creator, which uses it to pre-select subclasses and star recommended spells.

## Buffs and debuffs from the text

Spells, features and items get an Active Effect when their text describes one:

- **What it does:**
  - a bonus or penalty to AC;
  - a bonus to attack rolls, saving throws (Bless: "adds 1d4") or damage rolls;
  - speed up, down or to 0;
  - damage resistances;
  - conditions (Stunned, Restrained, Poisoned, knocked Prone, Invisible...).
- **How it ends:**
  - "until the end of your turn";
  - "until the start/end of your next turn";
  - "until the end of its next turn";
  - "for 1 minute";
  - "repeat the save at the end of each of its turns" (save ends);
  - concentration, or the spell's duration.

Each effect is linked to the activity that applies it: a debuff to the save or attack, a buff to the use or heal. Azeroth Combat then puts it on the right creatures and removes it when it ends. A permanent bonus on a passive feature ("While you are wearing armor, you gain a +1 bonus to AC") becomes an always-on effect. Mentions that aren't effects are skipped: immunities, "can't benefit from", "ends early if you have the Incapacitated condition".

## Pasting whole chapters

You can paste a whole chapter of the D&D Beyond reader at once. The importer:

- ignores what the reader copies along with the rules (art credits, image captions, "[alt text needed]", crest labels and pull quotes);
- stops each spell or feature where the book moves on to the next class or section;
- skips the tables and introductions in between.

Spells, subclass features, feats and invocations come out as separate entries ready to review. Class tables come along inside the feature they belong to.

It also reads the finer points of the rules text:

- damage that always lands, followed by a save for a condition (for example "takes 2d6 Force damage and must succeed on a Wisdom saving throw or have the Stunned condition"), becomes damage plus a separate save;
- a spell that also heals gets a second healing activity;
- "up to two targets" sets the target count;
- lingering or repeated damage isn't added to the first hit;
- reaction triggers are kept, whether written as "Reaction, which you take when…" or "when you take damage, you can take a Reaction", so Azeroth Combat can offer them at the right moment;
- save DCs written in words ("your spell save DC", "8 plus your Constitution modifier and Proficiency Bonus") become real DCs.

Tested on a full class chapter: 138 entries (67 spells, 64 features, 7 feats) imported with nothing left over.

## Good to know

- Everything you import stays in your world. Nothing is uploaded anywhere, and this repository contains no book text.
- Text pasted from other places works too, as long as it uses the usual 5e layout.
- Check anything flagged with a warning. Unusual wording (a damage formula written out in words, a homebrew area shape) may need a quick touch-up on the sheet.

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
| Features and traits | Choose **Class features / species traits** | Split at "Level 3: Name" headings, title lines, or "Name. Text" paragraphs. Each becomes a feature with its requirement (for example "Demon Hunter 3"), uses (including "a number of times equal to your proficiency bonus") and activities |
| Lore | Choose **Lore (journal page)** | A journal entry with the headings and paragraphs kept |

If an item has the same name as one in a compendium you have (the SRD, for example), its image is used.

## Good to know

- Everything you import stays in your world. Nothing is uploaded anywhere, and this repository contains no book text.
- Text pasted from other places works too, as long as it uses the usual 5e layout.
- Check anything flagged with a warning. Unusual wording (a damage formula written out in words, a homebrew area shape) may need a quick touch-up on the sheet.

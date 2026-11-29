# Azeroth Character Creator

A World of Warcraft-style character creator for *D&D: World of Warcraft* in Foundry VTT's dnd5e system. Built for the Honor's End campaign.

**Requires:** Foundry VTT v13 or v14 · dnd5e 4.0 or later
**Recommended:** [Azeroth FX](../README.md), for the "Watch on the battlefield" class showcase

## Install

In Foundry's (or the Forge's) **Setup → Add-on Modules → Install Module**, paste:

```
https://raw.githubusercontent.com/Jayty07/AzerothFX/main/character-creator/module.json
```

Enable **Azeroth Character Creator** in your world. Players with no assigned character see it when they log in (you can turn that off in the module settings). Anyone can open it from the **Azeroth Character Creator** button at the top of the Actors sidebar, or with `game.modules.get("azeroth-character-creator").api.open()`.

## The flow

| Step | What players do |
| --- | --- |
| Faction | Horde, Alliance or Neutral |
| Species | The book's 16 species, with heritage, clan or tribe options. Cross-faction choices are allowed, with a note on how they fit the story |
| Class | The 13 WoW classes in class colors, with their D&D build and specializations. Each shows a looping 2D combat preview of three signature moves. With Azeroth FX installed, **Watch on the battlefield** plays the real animations and sounds on the current scene, visible only to that player. Evoker is locked to dracthyr, and hero classes are flagged |
| Origin | 43 origins across Azeroth (19 Horde, 15 Alliance, 9 neutral) for both factions and neutrals, each tied to a place, a suggested background and renown, and a hook into Honor's End. Or write your own. Plus an optional personal tie to the story |
| Identity | Name, nickname, gender, age, height, place of birth, nationality, occupation |
| Looks & build … In practice | Every question from the character questionnaire, grouped as in the original note |
| Review & create | A summary, then create a new character or update one you own |

Answers save automatically in the player's browser, so they can close the window and come back.

## What it creates

- A **character actor** named for the hero, owned by the player, with the whole questionnaire written into the biography. The dnd5e details fields (gender, age, height, appearance, trait, ideal, bond, flaw) are filled from the matching answers.
- Optionally a **dossier journal** with the same text, owned by the player.
- Optionally assigns the actor as the player's character.
- Sets the character's **Azeroth FX class theme** automatically.

Players without permission to create actors send the character to an online GM, whose client creates it and gives the player ownership. A GM must be online for that.

The creator records species, class and background choices but doesn't add the book's rules items; D&D Beyond content doesn't carry into Foundry. After creating, drag the species, class and background items onto the sheet.

## Customizing

All content (factions, species, classes and their combat beats, origins, story ties, place names and every question) lives in `scripts/data.js`.

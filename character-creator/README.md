# Azeroth Character Creator

A World of Warcraft-style character creator for *D&D: World of Warcraft* in Foundry VTT's dnd5e system. Built for the Honor's End campaign.

**Requires:** Foundry VTT v13 or v14 · dnd5e 4.0 or later
**Recommended:** [Azeroth FX](../README.md) and [Azeroth Combat](../combat/README.md), for the "Watch on the battlefield" class showcase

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
| Class | The 13 WoW classes in class colors, with their D&D build and specializations. Each shows a looping combat preview of its signature moves on an overhead battle map, played the way Azeroth Combat runs them at the table (see below). **Watch on the battlefield** plays the same moves on the current scene, visible only to that player. Evoker is locked to dracthyr, and hero classes are flagged |
| Origin | 43 origins across Azeroth (19 Horde, 15 Alliance, 9 neutral), each tied to a place, a suggested background and renown, and a hook into Honor's End. Or write your own. Plus an optional personal tie to the story |
| Identity | Name, nickname, gender, age, height, place of birth, nationality, occupation |
| Looks & build … Id | Every question from the character questionnaire, grouped as in the original note |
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


## Class combat previews

The preview is an overhead battle map, like a Foundry scene: a gridded map themed to your faction (Durotar dirt for the Horde, Elwynn grass for the Alliance, flagstones for neutral) with your class token and a Training Dummy token, nameplates and status icons. Each class's signature moves (they change with the specialization) play as they would with Azeroth Combat:

1. Melee moves first step your token up next to the dummy. Then the move's icon box is pressed and the popup asks "Use Mortal Strike?" or "Cast Flash Heal on yourself?".
2. The **ready stance** appears:
   - melee weapons are drawn around the token at the same angles as on the real canvas (main hand at 45° from the aim, off hand at about 240°) for dual-wielders (Fury warriors, rogues, monks, Feral and Guardian druids, Frost death knights, demon hunters with their warglaives);
   - a bow, rifle or glaive is held in front, aimed at the target;
   - spells show an aura in the element's color.
3. The banner says what to pick and the reticle moves out. The dummy glows and is selected, or an area is placed: a circle for Flamestrike, a cone for Fire Breath, a line for Eye Beam, a burst for Holy Nova. Self-targeted moves light up the hero instead.
4. **Confirm** is pressed and the hit plays across the map: slashes on the dummy, arrows, bullets, bolts, a Throw Glaive that spins out and back, bursts, cones and beams.
5. The damage or healing number pops up, along with the status aura the move leaves: Bleeding, Hunter's Mark, Poisoned, Burning, Chilled, Shadow Word: Pain, Frightened, or a buff such as Battle Shout or Metamorphosis.

Click any move under the preview to replay it.

**Watch on the battlefield** plays the same flow on the scene, using Azeroth Combat's stance, banner and Confirm button, Azeroth FX's animation, and a status-aura preview:

- Select a token (and target another) to watch it on them, or it plays in the middle of the view.
- Only you see it, and nothing is used, rolled or changed.
- Without Azeroth Combat it falls back to the plain Azeroth FX showcase.


## Your own faction, class and species art

The creator ships with no artwork. To make it look like your book, use images you have the right to use, such as art from a book you own. Upload them to your own Foundry or Forge asset library, not to this repository. The art then appears:

- on the faction cards (filling the Horde, Alliance and Neutral cards);
- on the class and species cards;
- as a banner at the top of the side panel;
- on your token in the battle-map preview;
- on the review card.

There are two ways to add it:

- **An art folder.** In **Configure Settings → Azeroth Character Creator → Art folder**, pick a folder with one image per faction, class and species, named after them: `horde.webp`, `alliance-banner.png`, `neutral.jpg`, `warrior.webp`, `death-knight.png`, `elf.jpg` (or `blood elf.jpg`), `Class - Mage.webp`. Capitals, spaces, dashes and a `faction`/`class`/`species` prefix don't matter, and `factions/`, `classes/` and `species/` subfolders work too.
- **One at a time.** Use **Choose faction, class & species art** in the same settings to pick an image for any faction, class or species. A picture chosen there wins over the folder, and the window shows what the folder matched.

Without any art, the creator keeps its crests and initials.


## Building the character sheet (no D&D Beyond needed)

After Choose comes a **Build** group, like a D&D Beyond builder:

| Step | What you pick |
| --- | --- |
| Level & subclass | Starting level (hero classes start at 3), the Player's Handbook class your WoW class plays as (Paladin for a Death Knight, Barbarian for a Shaman…), and the subclass. Subclasses are pre-selected from the book's specialization guide when you've imported it, and the book's guide is shown (weapon masteries, fighting style, feats to consider). You also see the list of book features you'll get by level |
| Background | Any background in your world or the dnd5e SRD (your origin's suggestion is starred), or a **custom background**: name, description, ability increases (+2/+1 or +1/+1/+1), two skills, a tool, an Origin feat and starting gold. It becomes a background item on the sheet with those applied |
| Ability scores | Standard array, point buy (27 points), roll (4d6, drop the lowest) or manual, with a "Suggest for my class" button |
| Spells | Click a spell to read it (casting time, range, duration, components, description), then **Add to my spells**. Cantrips and spells come from your class's list, up to the highest level you can cast. Book spells marked for your class are included (Death Knight spells only for death knights), the book's recommendations for your specialization are starred, and "Use the book's picks" selects them |
| Equipment | Your class and background's starting equipment, or starting gold |

The species step also lets you pick the rules species item (an imported book species, or the SRD) whose traits are added.

When you press **Create** with "Build the sheet now" ticked:

1. Your ability scores are set.
2. dnd5e's own level-up windows open in turn for the species, background, class (and each level up to your starting level) and subclass. You make the detailed choices there: hit points, skills, the background's ability increases, feats and ability score improvements.
3. Your spells are added and prepared, and your starting equipment or gold is added.
4. WoW class features from the Book Importer arrive at their levels.

Rules come from your world first (anything you imported) and then the dnd5e system's SRD compendiums.


## Combat preview by specialization

The class page's combat preview plays your specialization's signature moves. All 39 specializations have their own set: Fury dual-wields, Protection fights with sword and shield, Survival uses a spear and bombs, Restoration heals, and so on. Pick a specialization to watch its moves; the spec's role (Tank, Healer, Damage, Support) and a one-line summary appear under the buttons. "Watch on the battlefield" plays the same set with Azeroth FX.

**Watch on the battlefield** plays the moves on the open scene. With a token selected (and another targeted), it plays on them. Otherwise it draws two stand-in tokens in the middle of your view for the length of the showcase: your hero (your class art, or the class color and initials, with your character's name) and a training dummy. Only you see them, and nothing is added to the scene.


## Title screen

The creator opens on a title screen in the spirit of a game's login screen. It's an animated scene from the campaign: Durotar at dusk, on the eve of the new warchief.
- A blood-red sunset with light rays and storm clouds rolling over, with lightning forking through them and lighting up the sky.
- Red mesas, and the spiked walls of a war-fortress with a burning gate.
- Banners whipping in the wind, braziers throwing off embers, wind riders crossing the sky and sand blowing across the ground.
- Smoke rising from burning caravans on the horizon, with the tagline "Not every fire on the horizon was lit by the Alliance."
- The fallen scattered outside the fortress gate and on the near ground, with dropped shields, broken spears and a sword in the earth, and crows circling over the walls.

The camera pushes in slowly. It's all original art (the banners carry a crossed-axes crest), with the campaign's name on a banner and a realm box.
- **Continue** picks up your draft, and **Create New Character** starts over (after asking).
- **Options** (GM), **Credits** and **Quit** sit in the corner. The speaker button mutes the music.
- Click the "Azeroth" title in the creator's sidebar to come back to it.

Set your own background picture in **Title screen picture**, or turn the title screen off per player with **Show the title screen**. **Title screen motion** (per player) has four levels:
- **Automatic** (default): full animation, or Gentle when your computer asks for reduced motion.
- **Full:** everything.
- **Gentle:** flames, embers, smoke, banners, clouds and sand still move, without the camera push-in or lightning flashes.
- **Still:** a single frame, for slower computers. This also makes the class preview skip its animation.

## Music

Music plays while the creator is open, for you alone:
- one track for the title screen and before a faction is chosen;
- one each for Horde, Alliance and Neutral, crossfading when you pick a faction.

The scene's playlist music fades down meanwhile and comes back when you close the creator.

Four original loops are built in, made for this module with `tools/make_music.py`: a slow cinematic theme, war drums and a horn, strings and harp, and mystical pads with chimes. Replace any of them in the settings (**Music: Horde** and so on) with an audio file, or with a playlist written as `playlist:Name`, using music you have the right to use. Each player has an on/off switch, a volume slider and **Fade the scene's music while the creator is open**.

## Backgrounds from your origin

Each of the 43 origins comes with its own background, named after it (Valley of Trials Recruit, Echo Isles Initiate, Kirin Tor Apprentice...). It has three abilities (+2/+1 by default), two skills, a tool, an Origin feat and gear that fit the origin's story. A homemade origin gets one built from its suggested background type.

Picking an origin fills it in on the Background step, starred at the top. Change origins and it follows along. Once you edit it, or choose a different background, it stays as you left it. **Reset to my origin** brings it back.


## Updating an existing character

On the title screen, **Update Existing Character** lists your characters with portrait, level, species and class. The GM sees every player character. Pick one to load it into the creator:
- **Made in the creator:** everything comes back as it was chosen (the creator's choices are saved on the character).
- **Made on the sheet:** the creator reads the name, gender, age and height, species, class and level, subclass, background, ability scores, and the appearance, trait, ideal, bond and flaw.

Change any step, then press **Save changes** on Review. Your in-progress new character is kept separately, and an unsaved edit is remembered for next time. **Stop editing** returns to the title screen.

**What changes on the sheet.** Saving updates the name, details and the creator's notes, then shows a checklist of what's different from the sheet. Everything is ticked; untick what you don't want:
- **Replace species / background:** dnd5e removes what the old one granted, then the new one's choices open. A custom or origin background adds its increases, skills, tool, feat and gold.
- **Level up** to the level chosen in the creator, through dnd5e's level-up windows.
- **Add subclass**, once the level allows it.
- **Add spells** chosen in the creator that the sheet doesn't have.
- **Add starting equipment**, when the sheet has none.
- **Set ability scores**, only if you edited them in the creator.

Nothing else is removed, the character is never leveled down, and a different class isn't added on top of the one on the sheet (you're told instead).

**The biography.** The creator writes its own part (faction, species, class, origin, story tie, your answers) and updates that part in place on every save. Anything you wrote yourself around it stays. If the creator's part was edited on the sheet, it's left alone unless you tick **Rewrite the whole biography**.

## Leveling up

Each character in **Update Existing Character** has a **Level Up** button, and so does the Review step while editing. It opens dnd5e's level-up window for the character's class (you're asked which class if there's more than one). That window covers hit points, new features, feats or ability score increases, and the subclass at its level. Book features from the Book Importer arrive automatically.

Spellcasters then land on the creator's Spells step, with the new spell levels available and the book's picks starred. Choose the new spells, then **Save changes** to add them.

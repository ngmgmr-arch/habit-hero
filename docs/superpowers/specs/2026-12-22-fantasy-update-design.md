# Fantasy update — approved design

**Why:** the user tried the first version and simply forgot to open it. The new version gives a daily reason to come back (a journey that moves), a hero worth looking at, and reminders that live in the phone's own calendar.

**Goals:** log a day in seconds; visible progress every day; a natural anime-style hero (original character); no punishment for absence.
**Not in this version:** server push (needs the user's own Cloudflare account), real money, social features.
**Must never happen:** progress lost, the private habit named anywhere, habit data leaving the phone.

## Rules
- **Step:** a day with at least half the active habits done (minimum counts). Only un-logging the same day can take it back; slips and absence never do.
- **Regions:** camp 0, village 7, forest 21, mountain 45, castle 90. Each opens a chest; after 90 a supply chest every 30 steps.
- **Gold:** XP earned + chest gold − spent. Buying never lowers XP or level.
- **Gear slots:** weapon, outfit, head, cape, companion. Rare pieces come only from chests. With no outfit chosen the hero wears his stage outfit. Head pieces are a band, circlet and crown: full helmets cut through the hair.
- **Report:** last finished week (Saturday–Friday) against the one before, the most improved habit, the clearly weakest weekday over four weeks, one tip.
- **Calendar file:** one daily repeating alert per chosen habit. The fortress is always "لحظة ثبات". No link inside events: on iOS it would open Safari, whose storage is separate from the home-screen app.

## Approaches considered for the hero
1. Keep the low-poly men and restyle them: cheap, but the user rejected the look.
2. **VRM anime body + our own outfits (chosen):** natural face, blinking, hair physics, CC0, 1.6 MB.
3. Pre-rendered 2D art: prettiest stills, but gear, muscles and surroundings could not combine freely.

## Structure
`src/core/{journey,gear,report,calendar}.ts` are pure and tested. `src/three/hero` is the character, `world.ts` the regions, `room.ts` items that grow with each trait, `companion.ts` and `aura.ts` the extras. Old saves gain steps from their logs on first load.

# Untitled Armies

[Party, troop trees, deployment and equipment](ROADMAP.md)

## V4.35 — Online Campaign preview

Open **Online Campaign**, create a room, and share the invite link. Each friend joins with a traveler name and gets a party on the same Asterra map. Tap the map to travel and visit Valdoria to buy from the room's shared grain stock. Reopen the link in the same browser to recover your traveler.

Online rooms and the solo campaign use separate saves. This preview covers shared travel and the Valdoria market. Run `npm install` and `npm start` from the game directory for local development, then open `http://localhost:3000`. Set `DATABASE_URL` to use Postgres. Without it, the Node server stores rooms on disk for local play.

## V4.34 — Cormorant Hold

Earn three renown and request a charter at Valdoria. Travel to Cormorant Hold to assault the gate or prepare a breach with four timber, two iron, and one tool. Waiting for the breach advances campaign time and spends provisions. Win the playable siege to claim the castle.

Open the castle's Armory to design rank-one troops and build two branches per design through rank six. Revisions apply to new recruits. Refit selected soldiers from real equipment stock and train survivors into branches. Station troops in the garrison and fund their upkeep from the castle stores. Lead them in the counterattack expected three days after capture.

Classic practice and Battle Lab remain available. Existing campaign saves keep their company, progress, and issued gear.

## V4.33 — Campaign controls and equipment costs

Issue an owned forged weapon to a compatible soldier at a smithy or produce a batch through a town workshop. A finished weapon equips one soldier. Previous campaign saves retain their saved loadouts.

The campaign menus show campaign activities. The direct links below still open Classic practice and Battle Lab. Local developers can open `index.html?debug=1` on `localhost` or `127.0.0.1` for the campaign debugging helpers.

## V4.31 — Regional melee smithing

Compare a sword, spear, pike, or axe against your equipped weapon using the same reach, timing, damage, and stamina calculations as the battle engine. Quick, Balanced, and Heavy finishes tune handling and impact. The smithy shows the Standard or Fine result before you pay.

Learn regional parts at Valdoria, Frostheim, and Granitehall, or study a weapon recovered from a patrol that carried the design. Mix compatible parts at any smithy. Order a batch of a learned design from Forged gear at a funded town or capital workshop, then issue finished weapons to compatible soldiers from the Market workshop panel. Issued gear follows each soldier into battle. Existing equipment and recipes retain their saved designs.

## V4.30 — Combat specializations and company specialists

At skill 35, choose one Archery specialization and one Melee specialization. The character sheet shows their conditions and progress. Advanced forged bows show their Archery and Strength requirements at the smithy, capital markets, and in the inventory. Bow comparisons show draw, stamina, damage, and range.

Assign a scout, medic, and quartermaster in Company. Their skills affect watchtower scouting, treatment, and daily upkeep. Specialists gain practice through their duties. The hero covers a vacant post or fills in for a wounded or unavailable soldier. Inns, markets, and battle reports show where the bonuses and practice came from.

## V4.29 — Character stats and training

Character shows five attributes with upgrade previews and eight skills that improve through action. Inspect profiles from the company roster, town and faction panels, and world encounters.

The hero and both battle lines use the same profile rules. Individual soldiers keep their service history through wounds and promotions. Noble profiles shape travel and household finances. The Valdorian pilot household trains through its duties, and the pilot bandit chief learns from returned plunder and adjusts where raiders look for targets. Medicine, Scouting, Stewardship, Persuasion, and Smithing affect campaign actions and their displayed quotes.

## V4.28 — Player support and NPC battlefield tactics

NPC commanders look for exposed archers. When mounted troops have a suitable opening, they favor that wing while infantry occupies the center. Ground still affects the choice. NPC commanders also consider enemy morale and relative numbers before pressing the attack.

On the player's side, automatic infantry can screen threatened archers while the archers withdraw and mounted troops hold a flank. The hero's Auto and Manual controls are independent of army orders. Direct orders take priority until the selected group returns to AI.

## V4.27 — Generated open-field terrain

Nearby campaign geography and party approach shape the field around an encounter. Trees intercept missiles and affect movement. Classic practice offers a wooded ridge and ford, a woodland road, and an open valley.

## V4.25 — Terrain and battlefield tactics

Campaign battles and Classic 50v50 use the same seven seeded battlefield types. Crests, woodland edges, gaps between rocks, and shallow fords give formations distinct routes. The commander weighs marching cost, frontage, enemy pressure, and firing lines before assigning infantry, archers, cavalry, and horse archers their own positions. Formations narrow through tight ground and spread out when they reach room.

Use **Map** during battle or deployment to see the whole field. Friendly AI routes appear on that view, and you can tap there when placing a formation. Manual orders still take priority. Classic practice can field the same bandit types and camp levels as the campaign without changing a save.

## V4.23 — Following moving parties

A tap follows the party you pressed, even if its marker moves before you lift your finger. Your company keeps updating its route to the party’s current position and opens the encounter when you reach it. If another band interrupts the chase, leaving the encounter resumes the original pursuit.

## V4.22 — Bandit hideouts

New campaigns place five hideouts across Asterra. Timber Archers, Road Robbers, Highland Deserters, Marsh Runners, and Steppe Riders have their own terrain and combat gear. Each level-one hideout starts with three bands. Raiders target nearby caravans and vulnerable villages, then carry the loot back to their camp.

A camp's accumulated gold and goods raise it up to level five. Each level adds a band slot and increases party strength, gear quality, and raid range. Select a camp to see its territory, then travel to it to inspect the guards and stash or attack in a tactical battle. Victory scatters its bands and recovers its stockpile. A new level-one hideout can appear elsewhere six days later.

## V4.21 — A fuller Asterra

Asterra now has 240 settlements. Each realm gained twelve villages, three towns, and a castle. Terrain and nearby trade roads guide placement, and new settlements have roads into their local network. The original capitals, settlements, and landmarks retain their save IDs.

Rivers and high ridges shape travel. Cross rivers at bridges or fords and take a pass through the highest ridges. The expansion adds fourteen bridges, three mountain passes, and new watchtowers, roadside camps, ruins, and groves. The map reveals local markers as you zoom and gives priority to selected places and major centers when labels would overlap.

## V4.20 — Settlement roles and supply roads

The first settlement screen shows its role and two main actions. Capitals have a Great Hall for the ruling household, holdings, and store reports. Town trades reflect local resources, smithing towns attract iron deliveries, and major markets buy more workshop output.

Valecrown guards the Duskford–Redmarsh grain route. Patrols use castle defenders and grain, and survivors return to the garrison. Convoys take grain from Duskford and deliver it to Redmarsh if they reach the market. Find the route in any of the three settlements. Escorting the convoy lets you battle nearby raiders and earn a reward on delivery. Local news records deliveries and losses.

Landmark journeys open an interaction when you arrive. Scout from watchtowers, rest at roadside camps, cross rivers at fords, or track raiders from outlaw camps. Defeated camp bands take four days to regroup.

## V4.19 — Living noble houses

The 20 houses have 200 named members across three generations. In **The Ten Factions**, open a family's tree to see parents, partners, siblings, cousins, current locations, and retinue sizes. Use **Find** to inspect a relative's current party or settlement. Talk to relatives in **People here** or after approaching them on the road. All 140 adults have individual retinues and travel on staggered schedules. Children can be met with their parents.

House holdings bring in tax and production income. The house pays to recruit and maintain its retinues, and losses on patrol persist. Stewards can take surplus goods from a family village to cover shortages at their own seat. Older saves retain their original names, appearances, and the two Valdorian pilot routes.

## V4.18 — Prisoners and smithy workshops

Take up to twelve prisoners from enemies who surrender in campaign victories. Open **Party** to release captives, or visit a **Garrison** to ransom realm soldiers in a town or capital and turn in outlaws. The game shows captives and any overflow on the battle aftermath.

Open **Market** in a town or capital to fund a smithy with gold, iron, timber, and tools. Choose swords, spears, or axes and send output to the market or reserve it for the company. The smithy draws on its reserves and buys missing materials from the actual market. Withdraw net proceeds from sales, pick up finished weapons, or issue a complete batch to a compatible troop group. Workshops progress on campaign days and can wait for stock, money, buyers, or storage space.

## V4.17 — Character creation and noble families

Choose your hero's name, homeland, background, age, and appearance, or roll a new look. Every new campaign generates 20 noble families with a head, partner, and two children each. See household ages, names, and looks in **The Ten Factions** and **People here** at the family seat. House heads can discuss local roads and provide retainers at their seats when present. Existing saves preserve their named leaders and active trips. The generator takes a seed, realm descriptions, houses, and seats, so it can be reused with other maps.

## V4.16 — Valdorian nobles

Meet King Edric at Valdoria or on his visits to Redmarsh. Lady Isolde rides from Valecrown to inspect the roads toward Duskford. Both return home between trips. Open **People here** in the town overview or follow a gold crown marker to speak to the same leader on the road. Road reports describe nearby outlaws. House retainers are available at the noble's seat when they are in residence, subject to the usual favor and daily limits. Noble locations and itineraries persist in campaign saves.

## V4.15 — Road reliability

Bounties close when the marked band is gone. The contract board can offer another target, and older saves clear stale bounties when loaded. Path planning takes turns across road parties, so a blocked group leaves other parties a chance to find a route.

## V4.14 — Modular axes and bows

Build axes from heads, hafts and grips, and bows from limbs, grips and strings. Bow parts affect projectile range, damage, draw time and stamina use. Carry an arrow quiver and arrows to shoot in campaign battles. Archer troop types can use a forged bow pattern alongside their own sidearm pattern. Classic practice offers catalog presets using its own test equipment.

## V4.13 — Smithy & battlefield loot

Forge swords and spears at town, capital and castle smithies. Choose parts and a finish to tune reach, damage, handling and weight. Pay with materials and denars or use the all-gold price. Equip the finished weapon or submit it as a pattern for a compatible troop type. Victories recover equipment actually carried by defeated enemies. Sell spare gear or salvage it for materials at a smithy.

## V4.12 — Deployment & Reserves

Choose **Plan deployment** before a campaign or Classic practice battle. Pick who starts, hold fit troops back in reserve, and place formations on your side of the battlefield. A company of up to 75 can field 50 troops at once. Reserves stay off the field for that battle and keep their campaign health and training. **Quick Start** uses the default lineup and starts immediately.

## V4.11 — Party & Promotions

Recruit by quantity, train troops in tactical battles, and promote fit survivors individually. Valdorian recruits can train as shield infantry, pikemen, or archers. Valdorian house retainers can become Household Lancers. The party shows daily wages, field rest restores the hero, and inns treat up to three wounded troops per stay.

## V4.10.5 — Wait on the campaign map

- Tap Play or a speed button to pass time in place while the world moves. Tap Pause to stop waiting, or give a travel order to return to movement-driven time at normal speed. Entering a town or another menu ends waiting.

## V4.10.4 — Formations face the enemy

- Formations turn toward the enemy before moving and adjust their heading during a march or while defending. Turns preserve spacing and wait for room near battlefield edges.

## V4.10.3 — Shared campaign and practice battles

- Classic 50v50 opens a practice setup for the campaign battle engine. Configure both forces or start with 50 troops per side, choose a terrain and seed, and replay the scenario.
- Both modes show the same Select, Formation, Attack, Defend, Stop and Retreat buttons on the field. The Orders panel also lets you select troop groups and set the AI commander's personality, directive and infantry doctrine.
- Allied troops can stand closer in formation. Stationary allies give way to troops moving under orders. Weapon reach and hit detection use the existing combat rules.
- Practice runs without campaign storage. The original Classic sandbox is available from the setup page and the Six-Arena Battle Lab remains available.

## V4.10.2 — Battle speed, rock routing and formation movement

- Use the 1×, 2× or 3× buttons in the battle header. Every campaign battle starts at 1×.
- Troops route around tree trunks and rocks. AI formations narrow on tight approaches, and ordered formations recover their assigned spacing in the clear.
- In **Orders**, choose a formation, then **Move here** and tap the battlefield. The group forms up, follows a shared route, and holds its shape at the destination. **Advance** keeps the formation until the troops enter combat.

## V4.10.1 — Hero survival and fullscreen

- In Auto, the hero follows behind the company, falls back when wounded, and can withdraw if the company breaks. Manual movement responds to quick directional taps and sliding across the control pad.
- The campaign menu, overworld and battle have fullscreen controls. A badly wounded hero can go straight to the inn from the aftermath screen when a settlement is within reach.

## V4.10 — Trade regions, noble houses and troop equipment

- Five major markets hold more stock. Nearby villages form grain, timber, iron and salt regions, while towns turn timber and iron into tools. Map symbols distinguish markets, castles and specialists.
- Two houses in each realm hold the capital and a castle. Contracts earn favor with their patron house. With 16 favor, you can recruit trained retainers from that house's seat.
- All 30 realm and tier combinations have distinct troop kits. In the party screen, use **Weapon designer** to generate or name a weapon, choose a style and assign it to that company troop type.
- Campaign battles use the assigned weapon and keep infantry, ranged troops and mounted troops in their roles. Existing saves retain their locations, recruits and inventory.

## V4.9.1 — Campaign and battle fixes

- Town actions respond to taps, keep the active tab in view and refresh the displayed resources. Overworld gestures distinguish travel taps from map panning and pinch zoom.
- Every settlement market can sell provisions. Caravans keep their cargo after reloading, and raids remove the cargo actually carried.
- Border disputes and trade compacts now build on earlier events. The peaceful opening, war limit and truces still govern how the kingdoms react.
- Battle results are kept until the campaign confirms a save. Older saves continue to load.

## V4.9 — A living economy and changing alliances

- **Settlements make and use resources.** Grain, timber, iron, tools and salt reflect each site's terrain and role. Town and castle workshops turn timber and iron into tools; households use grain to supply provisions, and war strains grain and iron reserves.
- **Trade follows supply and demand.** Every settlement has finite market stock; shortages raise prices within a fair price range. Buy and sell five-resource bundles, discover local materials at landmarks, and watch caravans carry surplus goods to markets that need them. Bandit raids can steal cargo.
- **Build useful local projects.** Spend denars, timber, iron and tools on a granary to expand grain storage and increase daily provisions. Project and market changes are saved with the campaign.
- **Peace can give way to conflict.** All ten realms start peacefully. Border disputes and shortages can strain relations, while trade compacts build trust and may lead to alliances. Wars require day 35, poor relations and high tension; one defensive ally may join. Each realm can fight at most two wars, the world allows at most two at a time, and a thirty-day truce with reduced tension slows repeat wars.
- **Older campaigns remain usable.** V4.x saves keep their existing format and receive safe defaults for diplomacy, resources and settlement projects.

## V4.8 — Bannerlord-inspired town activity hub

- **Town visits open a proper activity hub.** Choose Overview, Market, Inn, Garrison, Contracts or Local News, with clear actions and a quick return to the road.
- **Town time pauses while you decide.** Inn and Garrison show useful campaign details, local rumors react to nearby parties, and the hub is laid out for landscape phone screens.
- **Phone-first landscape play continues.** Portrait screens show a rotate prompt; town, encounter and menu screens keep their compact landscape layout.

## V4.7 — Phone-first landscape play

- **Landscape is the play orientation.** Portrait screens show a clear rotate prompt. Campaign launch also requests the browser's landscape lock where the installed browser supports it.
- **The campaign fits a short phone screen.** The map takes the available space, status chips scroll in a compact header, side panels open as drawers, and travel controls stay within thumb reach.
- **Town, encounter and menu screens are rearranged for landscape.** Town services, inventory and contracts remain usable in short-height screens, with independent scrolling for long lists.
- **Tactical battles keep a wide field and reachable controls.** The campaign battle now enforces the same landscape prompt and uses compact battlefield HUD, equipment and army-order controls. Classic and Lab already use landscape-only play; their controls remain touch-friendly.

## V4.6 — Kingdom standing and a living road network

- **Kingdoms remember your actions.** Existing faction reputation now has clear standing tiers. Contracts and victories against bandits improve local standing; attacking a patrol or caravan damages your relationship with its kingdom.
- **Standing changes settlement life.** Goods cost less with trusted factions. At high standing, volunteers are cheaper and more numerous; outlawed travelers are refused recruits. Town and faction screens show your relationship and recruiting status.
- **Road parties pursue their own goals.** Patrols hunt nearby outlaw bands, while bandits seek merchant caravans. They reroute as targets move and can fight, repel or raid one another during travel; a small trickle of travelers replaces losses over time.
- **World events respect campaign time.** Party movement and clashes advance only while the player travels. Towns, menus and the pause control still stop the world; distant encounters do not flood the player's event log.
- **Existing saves stay compatible.** V4.6 uses the current campaign save format and retains existing faction reputation, parties, markets and backups.

## V4.5 — Army command, economy, contracts and portable saves

- **Command your troops in campaign battles.** Issue advance, hold, stop or retreat orders to the whole company or a troop group; return any group to commander AI at any time. Hero Auto/Manual control remains separate.
- **Daily upkeep has consequences.** Travel and resting advance campaign days, charging troop wages and provisions. Paid, supplied troops recover morale; unpaid or hungry troops lose it, suffer health loss, and can desert if it collapses. The Quartermaster perk reduces upkeep.
- **Every settlement has its own market.** Capitals, towns, castles and villages stock different goods. Prosperity, biome and faction standing affect prices; finite stock slowly replenishes. The Silver Tongue perk improves market prices.
- **Perks make progression count.** Earn a perk point every three levels and choose from combat, command, trade, medical, supply and travel benefits. Equipment inventory shows a slot comparison before equipping.
- **Take campaign contracts.** Town boards offer courier, landmark survey and bandit bounty work. Up to three can be active; completion pays denars and XP and improves standing with a faction.
- **Export, import and restore saves.** Download or import a campaign JSON save from the title or pause menu. Two rotating local backups are available. Existing local saves remain on version 1 and gain sensible defaults for the new systems.
- **Testing modes stay intact.** Campaign battle orders are available in the campaign HUD; stress testing and combat lab controls remain isolated to Classic and Lab.

## V4.4 — Character growth, markets and hands-on campaign battles

- **Choose how to fight.** Campaign battles start in automatic mode, where your hero uses the battle AI. Switch to Manual at any time to move with WASD or the on-screen phone controls, hold attack, guard, and throw stones from an equipped pouch. Campaign battles do not expose stress tests, training switches, or other balance tools; Classic and Lab remain the test modes.
- **Generated open-field battles.** The ground, woods, roads and rivers around a campaign encounter shape the battlefield. The parties’ approach determines how that landscape sits between their lines. Practice offers repeatable seeds for wooded ridges, woodland roads, open valleys and other terrain. Tree trunks and rocks affect movement and intercept missiles, and tree crowns fade around nearby soldiers.
- **Character progression and gear.** Existing characters gain compatible defaults for strength, agility, tactics and leadership, plus four equipment slots, arrows, stones and provisions. XP grants levels and stat points. Town shops sell weapons, armor, shields, quivers, arrows and stones; battle loot can add equipment and supplies. Bow and rock pouch choices carry into battle, and ammunition spent returns to the campaign inventory.
- **Town visits pause the world.** Entering a settlement opens its service and market screen and pauses campaign time. Campaign time offers pause and 1×, 2× and 4× controls; roaming parties only move as the player travels. A compact time bar and larger touch targets support phones.
- **Existing campaign flow remains.** Pursuit, encounter conversations, troop casualties, survivors, rewards and local saves continue to use the existing V4.x campaign storage. Classic and Lab pages are unchanged.

## V4.3 — Automatic campaign battles and a focused battle HUD

- **Click to follow a moving party.** Selecting a roaming bandit, patrol, or caravan begins pursuit instead of simply inspecting their old coordinates. The player's route recalculates as the party moves, keeping the player camera centered while chasing (even if normal map-follow was disabled). Clicking a settlement still offers its normal route.
- **Conversations before combat.** Catching a party opens a modal with the other party's identity and strength, your troop totals, and choices to speak, trade/ask for news, lead troops into battle, or leave. Nearby hostile bandits also stop the player and open the encounter instead of automatically triggering a win/loss roll. Caravans can sell provisions.
- **Campaign battles run in real time.** `campaign-battle.html` uses the physical combat engine with your actual healthy faction troops, equipment, hero health and the enemy party's size. Both armies use their AI, morale, formations and terrain rules; the camera follows your commander. V4.4 adds the choice to take manual control.
- **Results matter in the campaign.** When the physical battle ends, a return button writes its troop-by-troop survivor and casualty records, the hero's remaining health, and winner into browser-local campaign storage. Returning applies deaths/captures, wounded soldiers, gold, experience, renown, loot and defeated world-party state. Returning results is single-use, so reloads cannot multiply loot. Troops beyond the 50-soldier battlefield limit remain in reserve. If you flee, the enemy remains on the world map.
- **The overworld feels inhabited.** 54 naturally scattered explorable locations now appear while zoomed in, including abandoned ruins, shrines, watchtowers, traveler camps, hidden groves and river fords. The first visit yields small provisions, denars and experience, and discovery progress saves between sessions. The map interface includes a **Nearby Discovery** option.

Campaign battles are fought on the existing 2D physics battlefield, not in a 3D third-person view. Settlement interactions, diplomacy and armies will keep evolving. Original `classic.html` and `lab.html` remain unchanged as developer test environments. Existing V4.x browser-local saves keep their format and remain usable.

## V4.1 — A more natural continent

Asterra's campaign geography has been rebuilt, not just recolored. The continent uses irregular coastlines with bays and peninsulas, mountain *ranges* with foothills, real downhill drainage, temperature decreasing with latitude, moisture from ocean winds and rain shadows, and a biome classification that blends from northern taiga and snow through central grasslands to southern steppes, scrub and desert. The terrain-aware faction frontier map now spreads through passes and valleys instead of making radial spokes around capitals. All 80 settlement identifiers and original faction capital coordinates are preserved for existing browser saves; old character/party positions that became water are relocated to nearby land on load.

All 80 settlements connect through a **79-link trade and village-road tree**, with primary trade roads following low-cost terrain and local village tracks linked to nearby towns rather than all seven locations directly back to a capital. Routes are true weighted A* polylines, not straight decorative threads; roads and travel avoid impassable water, cannot cut diagonally through river corners, and have 18 physical bridge crossings. River networks drain down actual terrain toward water. The world is rendered with a cached blended-color terrain atlas, softly contoured shorelines, rounded national boundaries, river channels, geographic labels and biome details. At full-continent scale, minor village tracks and smaller tributaries are hidden to prevent visual clutter.

The main menu now includes **Explore the World Atlas**—an interactive preview of the actual generated world, supporting dragging and zoom. Existing Classic 50v50 (`classic.html`) and Six-Arena Battle Lab (`lab.html`) remain unchanged. Campaign saves continue using browser-local storage.

A browser-based medieval warfare game in active development.

## V4.0 — Asterra Campaign Alpha

The main site now launches into a playable campaign **main menu** and a persistent, explorable continent called **Asterra**.

- **World map:** 12,000 × 8,200 world units with ten faction territories, 80 settlements (capitals, towns, castles, villages), roads, rivers, forests, mountains, snow, steppe, swamps and desert.
- **Character creation:** name, starting faction / homeland and background (wanderer, former soldier or merchant).
- **Travel:** click to select a settlement or plot a route, click open terrain to travel, WASD / arrow keys to walk, drag to pan, mouse wheel / buttons to zoom, minimap to recenter, adjustable time speed and pause.
- **Faction roster:** every kingdom has its own culture, locations, initial rivals and three-tier troop progression. Recruited units retain their faction template; upgrades consume denars. Custom troop equipment is **not** unlocked for a wandering character. The future player-founded-faction feature will allow defining custom troop templates.
- **Settlements:** enter, recruit volunteers, buy food, rest and hear rumors.
- **Party gameplay:** supplies and food consumption, money, health, experience, renown, level-ups, quests, roaming bandits, caravans and patrols. In V4.0, bandit encounters used an abstract strength roll. V4.2 replaces those rolls with controllable campaign battles.
- **Save / Continue:** browser-local save file in localStorage (auto-save plus explicit save) and persistent view preferences. Clearing browser storage or changing browser/device removes that local save.

### Links

- [Campaign main menu](https://untitled-armies.onrender.com/)
- [Classic 50v50 campaign practice](https://untitled-armies.onrender.com/classic.html)
- [Six-Arena Battle Lab](https://untitled-armies.onrender.com/lab.html)
- [Campaign tactical battlefield (only through encounters)](https://untitled-armies.onrender.com/campaign-battle.html)

The previous V3.6 default Battle Lab has been **preserved as `lab.html`**, so the campaign menu does not replace or discard any existing battle-test mechanics.

### Current limits and next steps

The campaign is still an evolving sandbox: it has upkeep, markets, faction standing, contracts and playable 2D battles, while lords, AI-led sieges, third-person battles and player-founded factions remain future work. Classic and Lab preserve the original combat test modes.

## Development

The app is static HTML, CSS and JavaScript: `index.html` (main menu / campaign), `campaign.css`, `world-data.js`, `campaign.js`, `campaign-battle.html` (playable campaign encounters), `classic.html` (combat testing), and `lab.html` (six-arena balance laboratory). No server or database is required for the present alpha.



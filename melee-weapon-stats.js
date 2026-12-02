(function () {
  'use strict';

  const attackStyles = {
    light: { cost: 10, damage: 1, cooldown: .68, stress: 8, effect: .20 },
    heavy: { cost: 29, damage: 2, cooldown: 1.36, stress: 18, effect: .34 }
  };
  const attackMoves = {
    slashRight: { label: 'Right slash', damageType: 'slash', style: 'light', from: -1.25, to: 1.27, wind: .21, active: .27, recover: .32, mult: 1, momentum: 1, stamina: 1 },
    slashLeft: { label: 'Left slash', damageType: 'slash', style: 'light', from: 1.25, to: -1.27, wind: .21, active: .27, recover: .32, mult: 1, momentum: 1, stamina: 1 },
    overhead: { label: 'Overhead slash', damageType: 'slash', style: 'heavy', from: -1.48, to: .55, wind: .29, active: .28, recover: .43, mult: 1.26, momentum: 1.2, stamina: 1.2 },
    thrust: { label: 'Stab', damageType: 'piercing', style: 'light', from: 0, to: 0, wind: .23, active: .22, recover: .31, mult: 1.13, momentum: .9, stamina: 1.05, thrust: true },
    pommel: { label: 'Pommel strike', damageType: 'blunt', style: 'heavy', from: -.45, to: .35, wind: .24, active: .19, recover: .34, mult: 1.1, momentum: 1.06, stamina: 1.05, short: true },
    butt: { label: 'Polearm butt strike', damageType: 'blunt', style: 'light', from: -.42, to: .30, wind: .18, active: .19, recover: .25, mult: .60, momentum: .68, stamina: .8, short: true },
    cleave: { label: 'Wide cleave', damageType: 'slash', style: 'heavy', from: -1.55, to: 1.57, wind: .38, active: .38, recover: .59, mult: 1.22, momentum: 1.38, stamina: 1.48 }
  };
  const weaponProfiles = {
    shortsword: { label: 'Short sword', weight: 1.0, reach: 31, power: .91, momentum: 38, speed: .83, twoHand: false, moves: ['slashRight', 'slashLeft', 'thrust', 'pommel'], cleave: 1 },
    sword: { label: 'Arming sword', weight: 1.55, reach: 36, power: 1, momentum: 68, speed: 1, twoHand: false, moves: ['slashRight', 'slashLeft', 'overhead', 'thrust', 'pommel'], cleave: 1 },
    greatsword: { label: 'Greatsword', weight: 3.35, reach: 47, power: 1.25, momentum: 115, speed: 1.24, twoHand: true, moves: ['slashRight', 'slashLeft', 'overhead', 'thrust', 'cleave', 'pommel'], cleave: 5 },
    axe: { label: 'Battle axe', weight: 3.8, reach: 43, power: 1.38, momentum: 143, speed: 1.38, twoHand: true, moves: ['slashRight', 'slashLeft', 'overhead', 'cleave', 'pommel'], cleave: 6 },
    spear: { label: 'Infantry spear', weight: 2.0, reach: 65, power: 1.02, momentum: 82, speed: 1.04, twoHand: false, moves: ['thrust', 'butt'], cleave: 1 },
    pike: { label: 'Long pike', weight: 3.7, reach: 89, power: 1.13, momentum: 112, speed: 1.28, twoHand: true, moves: ['thrust', 'butt'], cleave: 1 },
    lance: { label: 'Cavalry lance', weight: 2.5, reach: 56, power: 1.23, momentum: 142, speed: 1.24, twoHand: false, moves: ['thrust', 'slashRight'], cleave: 1 }
  };
  const weaponSkillKey = { shortsword: 11, sword: 23, greatsword: 37, axe: 53, spear: 57, pike: 59, lance: 61 };
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const bounded = (value, fallback, min, max) => Number.isFinite(value) ? clamp(value, min, max) : fallback;
  const perkModule = () => window.UACharacterPerks;
  const isMeleeWeapon = (key) => typeof key === 'string' && Object.hasOwn(weaponProfiles, key);

  function forgeProfile(archetype, stats) {
    if (!isMeleeWeapon(archetype) || !Number.isFinite(stats?.weaponReach) || !Number.isFinite(stats?.weaponWeight)) return null;
    const base = weaponProfiles[archetype];
    return {
      ...base,
      reach: bounded(stats.weaponReach, base.reach, base.reach * .50, base.reach * 1.75),
      weight: bounded(stats.weaponWeight, base.weight, base.weight * .30, base.weight * 2),
      damageScale: bounded(stats.weaponDamage, 1, .60, 1.60),
      handlingScale: bounded(stats.weaponSpeed, 1, .55, 1.60),
      recoveryScale: bounded(stats.weaponRecovery, 1, .75, 1.30),
      staminaScale: bounded(stats.weaponStamina, 1, .75, 1.30),
      impactScale: bounded(stats.weaponImpact, 1, .75, 1.30),
      guardScale: bounded(stats.weaponGuard, 1, .75, 1.30)
    };
  }

  function trustedWeapon(input, archetype) {
    if (input?.version !== 2 || !isMeleeWeapon(archetype) || input.baseWeapon !== archetype) return null;
    const forge = window.UABattleForge;
    const build = forge?.normalizeBuild?.(input);
    if (build?.version !== 2 || build.baseWeapon !== archetype) return null;
    const result = forge.resolve?.(build, { baseWeapon: archetype });
    return result?.baseWeapon === archetype && result.category !== 'bow' ? result : null;
  }

  function meleeSkill(base, adjustment = 0) {
    return adjustment ? clamp(base + adjustment * 18, 8, 98) : base;
  }

  function heroFamiliarity(archetype) {
    if (!isMeleeWeapon(archetype)) return 35;
    // The commander trains with the stock arming sword before equipping other weapons.
    if (archetype === 'sword') return 85;
    const seed = 50 * 41 + weaponSkillKey[archetype] * 73 + 7;
    const roll = Math.sin(seed * 127.1 + 91.7) * 43758.5453;
    return Math.round(19 + (roll - Math.floor(roll)) * 65);
  }

  function trainingEfficiency(skill, familiarity) {
    const fluency = clamp((familiarity - 80) / 17, 0, 1);
    return clamp(1.16 - skill * .0022 - familiarity * .00125 - fluency * .035, .80, 1.18);
  }

  function parryResistance(weapon, skill, familiarity) {
    return weapon.momentum * (.53 + skill * .0047 + familiarity * .0038) * (weapon.guardScale ?? 1);
  }

  function attackPotential(weapon, move, actor = {}) {
    const { skill = 45, familiarity = 35, strength = 0, counter = false, specializations, legacyDamage = 1 } = actor;
    const style = attackStyles[move.style], heavy = move.style === 'heavy';
    const next = specializations?.melee && perkModule()?.meleeModifiers(specializations, { heavy, counter });
    const stamina = style.cost * move.stamina * (.60 + weapon.weight * .30) * trainingEfficiency(skill, familiarity) *
      (counter ? .83 : 1) * (next?.stamina ?? 1) * (weapon.staminaScale ?? 1);
    return {
      reach: weapon.reach * (move.short ? .62 : 1),
      damage: style.damage * weapon.power * move.mult * (weapon.damageScale ?? legacyDamage) * (1 + strength * .13),
      shieldPressure: weapon.momentum * move.momentum * (heavy ? 1.12 : 1) * (weapon.impactScale ?? 1),
      stamina,
      counterRecovery: next?.recovery ?? 1
    };
  }

  function attackMetrics(weapon, move, actor = {}) {
    const { skill = 45, familiarity = 35, strength = 0, agility = 0, stamina = 100,
      counter = false, mountedSlow = false, legacySpeed = 1 } = actor;
    const result = attackPotential(weapon, move, actor);
    const fluency = clamp((familiarity - 80) / 17, 0, 1);
    const handling = 1 - strength * .09 * clamp((weapon.weight - 1) * .52, 0, 1);
    const rate = weapon.speed * (1.10 - skill * .0015 - familiarity * .0008) *
      (1 - fluency * .04) * (stamina - result.stamina < 24 ? 1.16 : 1) * (counter ? .82 : 1) *
      handling * (mountedSlow ? 1.24 : 1) / (weapon.handlingScale ?? legacySpeed);
    const windup = move.wind * rate;
    const active = move.active * rate;
    const recovery = move.recover * rate * (1 - agility * .12) * result.counterRecovery * (weapon.recoveryScale ?? 1);
    return { ...result, windup, active, attackTime: windup + active, recovery };
  }

  function side(descriptor, hero, options) {
    const design = descriptor?.weapon;
    const itemId = descriptor?.itemId;
    const archetype = design?.baseWeapon || itemId;
    if (!isMeleeWeapon(archetype) || design?.category === 'bow') return null;
    const weapon = forgeProfile(archetype, design?.stats) || weaponProfiles[archetype];
    const name = weapon.moves.includes('overhead') ? 'overhead' :
      (['spear', 'pike', 'lance'].includes(archetype) ? 'thrust' : 'slashRight');
    const move = attackMoves[name];
    const stats = window.UACharacterStats;
    const base = perkModule()?.heroBaseSkill(hero?.level, options.perks) ?? 59;
    const effect = key => stats?.effect(hero, key) ?? 0;
    const metrics = attackMetrics(weapon, move, {
      skill: meleeSkill(base, effect('melee')), familiarity: heroFamiliarity(archetype),
      strength: effect('strength'), agility: effect('agility'), specializations: options.specializations
    });
    return {
      itemId: itemId || archetype, name: String(design?.name || weapon.label), baseWeapon: archetype, moveLabel: move.label,
      reach: metrics.reach, damage: metrics.damage, windup: metrics.windup, attackTime: metrics.attackTime,
      recovery: metrics.recovery, stamina: metrics.stamina, shieldPressure: metrics.shieldPressure, weight: weapon.weight
    };
  }

  function compare(profile, current, next, { perks = [], specializations } = {}) {
    const context = 'Standing attack at full stamina, before armor and terrain. Higher shield pressure makes the blow harder to block.';
    const options = { perks, specializations };
    const before = side(current, profile, options), after = side(next, profile, options);
    if (!after) return { valid: false, hasComparison: false, current: before, next: null, delta: null, context, reason: 'Select a melee weapon to preview.' };
    const keys = ['reach', 'damage', 'windup', 'attackTime', 'recovery', 'stamina', 'shieldPressure', 'weight'];
    const delta = before ? Object.fromEntries(keys.map(key => [key, after[key] - before[key]])) : null;
    return { valid: true, hasComparison: !!before, current: before, next: after, delta, context };
  }

  window.UAMeleeWeaponStats = { attackStyles, attackMoves, weaponProfiles, weaponSkillKey,
    isMeleeWeapon, forgeProfile, trustedWeapon, meleeSkill, heroFamiliarity, trainingEfficiency,
    parryResistance, attackPotential, attackMetrics, compare };
})();

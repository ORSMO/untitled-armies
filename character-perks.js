(function () {
  'use strict';

  const ARCHERY_RULES = Object.freeze({
    stationarySpeed: 8,
    followUpSeconds: 4,
    reloadStamina: 35,
    steadyScatter: .78,
    quickReload: .85
  });
  const MELEE_RULES = Object.freeze({ heavyStamina: .84, counterRecovery: .78 });
  const milestones = [
    { skill: 'archery', required: 35, choices: [
      { id: 'steady-aim', name: 'Steady Aim', description: 'Stationary shots in Hero Auto have 22% less spread.' },
      { id: 'quick-nock', name: 'Quick Nock', description: 'Reload time drops 15% after two stationary bow shots within 4 seconds if you have at least 35 stamina left.' }
    ] },
    { skill: 'melee', required: 35, choices: [
      { id: 'weapon-control', name: 'Weapon Control', description: 'Heavy attacks use 16% less stamina.' },
      { id: 'counter-step', name: 'Counter Step', description: 'Recovery time drops 22% for melee counterattacks after a successful parry.' }
    ] }
  ];

  function chosenFor(selections, milestone) {
    if (!selections || typeof selections !== 'object' || !Object.hasOwn(selections, milestone.skill)) return null;
    const id = selections[milestone.skill];
    return milestone.choices.some(choice => choice.id === id) ? id : null;
  }

  function normalize(selections) {
    const safe = {};
    for (const milestone of milestones) {
      const id = chosenFor(selections, milestone);
      if (id) safe[milestone.skill] = id;
    }
    return safe;
  }

  function has(selections, id) {
    return typeof id === 'string' && milestones.some(milestone => chosenFor(selections, milestone) === id);
  }

  function qualifies(profile, milestone) {
    const value = profile?.skills?.[milestone.skill];
    return Number.isFinite(value) && value >= milestone.required;
  }

  function choices(profile, selections) {
    return milestones.map(milestone => {
      const chosen = chosenFor(selections, milestone);
      return {
        skill: milestone.skill, required: milestone.required,
        choices: milestone.choices.map(choice => ({ ...choice })),
        chosen, available: !chosen && qualifies(profile, milestone)
      };
    });
  }

  function select(profile, selections, id) {
    const milestone = milestones.find(entry => entry.choices.some(choice => choice.id === id));
    if (!milestone || chosenFor(selections, milestone) || !qualifies(profile, milestone)) return null;
    return { ...normalize(selections), [milestone.skill]: id };
  }

  function archeryModifiers(selections, {
    weapon = 'bow', stationary = false, followUp = false, stamina = 0, manual = false
  } = {}) {
    const bow = weapon === 'bow' || weapon === 'horsebow';
    const planted = bow && stationary;
    return {
      scatter: planted && !manual && has(selections, 'steady-aim') ? ARCHERY_RULES.steadyScatter : 1,
      reload: planted && followUp && stamina >= ARCHERY_RULES.reloadStamina && has(selections, 'quick-nock')
        ? ARCHERY_RULES.quickReload : 1
    };
  }

  function meleeModifiers(selections, { heavy = false, counter = false } = {}) {
    return {
      stamina: heavy && has(selections, 'weapon-control') ? MELEE_RULES.heavyStamina : 1,
      recovery: counter && has(selections, 'counter-step') ? MELEE_RULES.counterRecovery : 1
    };
  }

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  function heroBaseSkill(level, perks = []) {
    return clamp(58 + (Number(level) || 1) + (Array.isArray(perks) && perks.includes('armsmaster') ? 10 : 0), 35, 94);
  }
  function heroBowFamiliarity(bow) {
    const key = bow === 'horsebow' ? 101 : 67;
    const seed = 50 * 41 + key * 73 + 17;
    const roll = Math.sin(seed * 127.1 + 91.7) * 43758.5453;
    return Math.round(19 + (roll - Math.floor(roll)) * 65);
  }
  function archerySkill(base, effect) {
    return clamp(base + effect * 23, 8, 98);
  }
  function rangedTiming(skill, familiarity) {
    return clamp(1.23 - skill * .0022 - familiarity * .0014, .76, 1.19);
  }
  window.UACharacterPerks = { ARCHERY_RULES, choices, normalize, select, has, archeryModifiers, meleeModifiers,
    heroBaseSkill, heroBowFamiliarity, archerySkill, rangedTiming };
})();

import { ABILITY, choiceAbility } from './abilityNames.js?v=pirate-ability-finish-han-v1-christening-grog-v1-pirate-code-v1';

// Keep the choice mechanics/localization separate from the theatrical title.
export function choiceTitle(name) {
    return ({
        [ABILITY.banish]:'BANISH',
        [ABILITY.hang]:'HANGED OVER',
        [ABILITY.resurrection]:'RESURRECTION',
        [ABILITY.devil]:"DEAD MAN'S CHEST",
    })[name] || '';
}

// Public triggering card only: never substitute a selected card from anyone's hand.
const choicePhases = new Set(['exchange', 'trash', 'give', 'deathSwap', 'retrieve', 'ferry']);

export function choiceFocusState(round) {
    const active = choicePhases.has(round?.phase);
    const trigger = active && typeof round.effectTriggerCard?.id === 'string' ? round.effectTriggerCard : null;
    return { active, trigger, label: choiceAbility(round, trigger) };
}

export function renderChoiceFocus(round, table, host, makeCard, retrieveDialog = false) {
    const { active, trigger, label: name } = choiceFocusState(round);
    const card = retrieveDialog && round?.phase === 'retrieve' ? null : trigger;
    table.classList.toggle('is-choice-focus', active);
    host.hidden = !card;
    const id = card ? card.id + ':' + (name || '') : '';
    if (host.dataset.trigger === id) return;
    host.dataset.trigger = id;
    host.replaceChildren(...(card ? [makeCard(card)] : []));
    if (card && name) {
        const title = host.ownerDocument.createElement('strong');
        title.className = 'kt-choice-label';
        title.lang = 'en';
        title.textContent = choiceTitle(name);
        host.append(title);
    }
}

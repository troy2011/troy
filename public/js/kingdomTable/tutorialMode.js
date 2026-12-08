import { settlementHanBreakdown, formatHanEntry } from './match.js?v=173-death-1';
import { activeTableLanguage, localizedLabel, formatScoreHan } from './tableLocale.js?v=tournament-final-v1-doubloon-v1-christening-grog-v1-pirate-code-v1-pirate-flags-v2-mighty-clear-v1-role-names-v1-bundle-v160';
import { tutorialCopy as copy, tutorialText, tutorialPageUrl, tutorialIsEnglish } from './tutorialLocale.js?v=1-doubloon-v1-dealer-first-v1-christening-grog-v1-pirate-code-v1-pirate-flags-v2-mighty-clear-v1-role-names-v1-bundle-v160';
import { quickOutcome, quickAction } from './tutorialQuickCopy.js?v=tournament-final-v1-doubloon-v1-yoho-v1-christening-grog-v1-pirate-code-v1-mighty-clear-v1-role-names-v1-bundle-v160';
import { CHAPTERS, ME, NAMES, tutorialNames, startChapter, currentStep, chapterDone, perform, performCpu } from './tutorialScript.js?v=173-death-1';
export { CHAPTERS, NAMES, tutorialNames };
const DONE_KEY = 'tarot-kingdom-tutorial:done';
const $ = id => document.getElementById(id);
function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

export function doneChapters() {
    try { return new Set(JSON.parse(localStorage.getItem(DONE_KEY) || '[]')); } catch { return new Set(); }
}
function markDone(id) {
    const done = doneChapters();
    done.add(id);
    try { localStorage.setItem(DONE_KEY, JSON.stringify([...done])); } catch { /* This visit only. */ }
}


export function tutorialIndex(params) {
    const value = params.get('tutorial');
    if (!value || !/^\d+$/.test(value)) return null;
    const index = Number(value) - 1;
    return CHAPTERS[index] ? index : null;
}

export const tutorialHref = index => tutorialPageUrl('/tarot-kingdom-table.html?tutorial=' + (index+1));
const pickerHref = () => document.documentElement.dataset.tutorialPicker || '/tarot-kingdom-tutorial.html';
const shortTitles = { basics: 'Basics', numbers: 'Rank effects', majors: 'Major Arcana', roles: 'Five-card hands', finish: 'Call and finish' };
const introCue = { basics:['先に手札をなくせば勝ち','Play all your cards first to win.'], numbers:['数字の効果を試そう','Try the different rank effects.'], majors:['大札の効果を試そう','Explore the effects of Major Arcana cards.'], roles:['5枚役を出してみよう','Try playing a five-card hand.'], finish:['中央の札を奪って上がろう','Take the center card and go out.'] };

function disclosure(label, body) {
    const details = el('details','kt-tutorial-disclosure');
    details.append(el('summary','',label), ...body);
    return details;
}

export function createTutorialMode({ loadMatch, render, openDialog, closeDialog, selection, applyOrigins, clearSelection }) {
    let session, timer, reading, ready, finished, hint, detailText;
    const step = () => currentStep(session);
    const mine = () => ready && !reading && !finished && step()?.seat === ME && session.match.round.turn === ME;
    const title = () => copy(`第${session.index+1}章 ${session.chapter.title}`, `Chapter ${session.index+1}: ${tutorialText(session.chapter.title)}`);
    function selectAllowed(id) {
        if (!mine() || step().type !== 'play') return false;
        if (!step().cards.includes(id)) {
            hint = copy('光る札だけ選ぶ', 'Select only the glowing cards');
            paint();
            return false;
        }
        hint = '';
        return true;
    }
    function paint() {
        const current = step();
        const isMine = mine();
        const host = $('ktHand');
        const targets = new Set(isMine && current.type === 'play' ? current.cards : []);
        for (const node of host.children) {
            node.classList.toggle('is-tutorial-target', targets.has(node.dataset.card) && !selection().includes(node.dataset.card));
            node.classList.toggle('is-tutorial-other', targets.size > 0 && !targets.has(node.dataset.card));
        }
        const pick = selection();
        const canPlay = isMine && current.type === 'play' && pick.length === targets.size && pick.every(id=>targets.has(id));
        const canPass = isMine && current.type === 'pass';
        $('ktDraw').disabled = true;
        $('ktPlay').disabled ||= !canPlay;
        $('ktPass').disabled ||= !canPass;
        $('ktPlay').classList.toggle('is-tutorial-target', !$('ktPlay').disabled);
        $('ktPass').classList.toggle('is-tutorial-target', !$('ktPass').disabled);
        $('ktTutorialNext').hidden = !reading;
        $('ktTutorialNext').classList.toggle('is-tutorial-target', Boolean(reading));
        detailText = tutorialText(reading || (isMine ? current.before : ''));
        $('ktTutorialDetail').hidden = !detailText;
        const progress = session.chapter.steps.slice(0, session.step).filter(s=>s.seat===ME).length;
        const steps = session.chapter.steps.filter(s=>s.seat===ME).length;
        $('ktTutorialProgress').textContent = `${copy(title(), `Ch. ${session.index+1} · ${shortTitles[session.chapter.id]}`)}${copy('　', ' ')}${Math.min(progress+Number(isMine),steps)}/${steps}`;
        const text = hint || (reading ? quickOutcome(session.chapter.id, session.step - 1) : isMine
            ? quickAction(current.type, targets.size, pick.length, $('ktPlay').textContent)
            : finished ? copy('クリア！', 'Complete!') : !ready ? copy('準備できたら始める', 'Start when you are ready') : copy('相手の番', 'Opponent’s turn'));
        if ($('ktTutorialText').textContent !== text) {
            $('ktTutorialText').textContent = text;
            $('ktTutorialText').scrollTop = 0;
        }
        document.body.dataset.ttStep = `${session.index}:${session.step}${reading?':read':''}`;
    }

    function complete() {
        if (finished) return;
        finished = true;
        render();
        markDone(session.chapter.id);
        const last = session.index === CHAPTERS.length - 1;
        const extra = session.result ? resultBody(session) : [];
        extra.push(el('p','',tutorialText(session.chapter.outro)));
        if (session.chapter.table) extra.push(roleTable());
        const body = [];
        if (session.result) body.push(el('p','kt-result-note',copy('合計 ' + session.result.winnerHan + 'Đ', 'Total: ' + formatScoreHan(session.result.winnerHan, 'en'))));
        body.push(disclosure(session.result ? copy('得点とルールの詳細', 'Scoring and rules') : copy('ルールの詳細', 'Rules in detail'), extra));
        const next = last ? [copy('ホームへ', 'Home'),()=>{location.href=tutorialPageUrl('/tarot-kingdom-table.html');},true]
            : [copy('次の章へ', 'Next chapter'),()=>launch(session.index+1,true),true];
        openDialog(last ? copy('チュートリアル完了', 'Tutorial complete') : copy(`第${session.index+1}章 クリア`, `Chapter ${session.index+1} complete`), body, [next,[copy('章を終了', 'Exit chapter'),back]]);
    }
    function flow() {
        clearTimeout(timer);
        render();
        if (reading || finished || !ready) return;
        if (chapterDone(session)) { complete(); return; }
        if (step().seat !== ME) {
            timer = setTimeout(()=>{
                const current = step();
                const result = performCpu(session);
                if (result.ok) afterStep(current);
                else { hint = copy('章をやり直してください：' + result.reason, 'Please restart this chapter.'); ready=false; render(); }
            }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 420 : 760);
        }
    }
    function afterStep(current) {
        hint = '';
        reading = current.after || '';
        flow();
        if (reading) $('ktTutorialNext').focus({preventScroll:true});
    }
    function act(type) {
        if (!mine()) return;
        const current = step();
        const ids = selection();
        const result = perform(session,{seat:ME,type,ids});
        if (!result.ok) { hint=tutorialIsEnglish() && /[\u3040-\u30ff\u3400-\u9fff]/u.test(result.reason) ? 'Please follow the highlighted move.' : result.reason; paint(); return; }
        if (type==='play') applyOrigins(ids);
        clearSelection();
        afterStep(current);
    }

    function launch(index, replace = false) {
        clearTimeout(timer);
        closeDialog();
        session = startChapter(index);
        ready = finished = false;
        reading = hint = '';
        if (replace) history.replaceState(history.state,'',tutorialHref(index));
        loadMatch(session.match);
        render();
        openDialog(title(),[el('p','',copy(...introCue[session.chapter.id])), disclosure(copy('詳しい説明', 'More details'),[el('p','',tutorialText(session.chapter.intro))])],[[copy('始める', 'Start'),()=>{closeDialog();ready=true;flow();},true]]);
    }
    function back() {
        clearTimeout(timer);
        // A chapter opened from the list returns to that entry, without making Back reopen it.
        const from = document.referrer ? new URL(document.referrer) : null;
        if (from?.origin===location.origin && from.pathname === pickerHref() && !from.searchParams.has('chapter')) history.back();
        else location.replace(tutorialPageUrl(pickerHref()));
    }
    $('ktTutorialDetail').addEventListener('click', () => {
        if (!detailText) return;
        $('ktTutorialDetailText').textContent = detailText;
        $('ktTutorialDetailDialog').showModal();
    });
    $('ktTutorialNext').addEventListener('click',()=>{reading='';flow();});
    $('ktTutorialRestart').addEventListener('click',()=>launch(session.index));
    $('ktTutorialExit').addEventListener('click',back);
    return { launch, paint, selectAllowed, act, refresh:()=>render() };
}

function resultBody(session) {
    const result = session.result;
    const match = session.match, round = match.round, rules = match.rules, w = result.winner;
    const notes = el('ul', 'kt-result-note kt-han-breakdown');
    const language = activeTableLanguage();
    notes.lang = language;
    notes.setAttribute('aria-label', language === 'en' ? 'Đ breakdown' : 'Đの内訳');
    notes.append(...settlementHanBreakdown(match, result).map(entry => el('li', '', formatHanEntry(entry, language))));
    const head = el('p', 'kt-result-head');
    const names = tutorialNames(language);
    head.append(el('strong', '', copy(`${NAMES[w]} の上がり`, w === ME ? 'You went out' : `${names[w]} went out`)), el('span', 'kt-han-pill kt-han-pill-big', formatScoreHan(result.winnerHan, language)));
    const out = [head, notes];
    for (const pay of result.payments) {
        const extra = [];
        if (pay.aces) extra.push(copy(`A${pay.aces}枚 +${pay.aces * rules.aceHan}`, `${pay.aces} ${pay.aces === 1 ? 'Ace' : 'Aces'} +${pay.aces * rules.aceHan}`));
        if (round.dealer === pay.from) extra.push(copy(`親 +${rules.dealerHan}`, `Dealer +${rules.dealerHan}`));
        const text = el('p', 'kt-result-row', copy(
            `${NAMES[pay.from]}：${pay.cards}枚 × ${pay.han}Đ${extra.length ? `（${extra.join('、')}）` : ''} × ${rules.cardRate} ＝ `,
            `${names[pay.from]}: ${pay.cards} ${pay.cards === 1 ? 'card' : 'cards'} × ${formatScoreHan(pay.han, 'en')}${extra.length ? ` (${extra.join(', ')})` : ''} × ${rules.cardRate} = `
        ));
        text.append(el('strong', 'kt-chip', String(pay.paid)));
        out.push(text);
    }
    return out;
}

function roleTable() {
    const rows = [["ストレート", "2Đ"], ["フラッシュ", "2Đ"], ["フルハウス", "3Đ"], ["フォーカード", "4Đ"], ["ザ・ワールド", "5Đ"], ["ファイブカード", "8Đ"], ["ストレートフラッシュ", "8Đ"], ["ロイヤルストレートフラッシュ", "12Đ"]];
    const englishHan = ["2Đ", "2Đ", "3Đ", "4Đ", "5Đ", "8Đ", "8Đ", "12Đ"];
    const table = el('table', 'tt-table-han');
    table.append(el('caption', 'kt-dialog-label', copy('5枚役で場を流したときのĐ（弱い順）', 'Đ earned for clearing with a five-card hand (weakest first)')));
    const body = el('tbody');
    for (const [index, [name, han]] of rows.entries()) {
        const row = el('tr');
        const th = el('th', '', localizedLabel(name, activeTableLanguage()));
        th.scope = 'row';
        row.append(th, el('td', '', copy(han, englishHan[index])));
        body.append(row);
    }
    table.append(body);
    const notes = el('ul', 'tt-rules');
    notes.append(el('li', '', copy('中央の札を奪った役は表より1Đ少なくなります。フルハウスは手札4枚に合う数字が1種類なら2Đ、2種類なら1Đ。', 'Taking the center card normally subtracts 1Đ. Full House: 2Đ with one completing number, 1 with two, using the selected four cards.')),
        el('li', '', copy('小札A4枚に愚者（0）・魔術師（1）・悪魔（15）のいずれかを足すとファイブカード。それ以外の5枚目ならフォーカード。中央の白札は、21（世界）を含む白札5枚をそろえるときだけ奪えます。', 'Four Minor Aces plus the Fool (0), Magician (1), or Devil (15) make Five of a Kind. With any other fifth card, they make Four of a Kind. You can only take a white center card by making five white cards including 21 (The World).')));
    const wrap = el('div');
    wrap.append(table, notes);
    return wrap;
}

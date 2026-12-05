import { hasPhysicalSafetyConcern, isDocumentRequest, normalizeRequestText } from '@/lib/physical-safety';
import { findHomeSpecDeliverable } from './home-spec-deliverable';

const bookingVerbsEn = /(?:book|reserve|schedule|reschedule|cancel)/.source;
const bookingObjectsEn = /(?:flights?|tickets?|tables?|rooms?|appointments?|meetings?|reservations?|taxis?|cabs?|couriers?|delivery|deliveries)/.source;
const callObjectsEn = /(?:plumber|technician|electrician|repair service|taxi|cab|courier)/.source;
const actionEn = new RegExp(String.raw`\b(?:order (?:me|us)|order [^.!?\n]{1,70} from|place an order|call (?:(?:a|an|the|my) )?${callObjectsEn}|${bookingVerbsEn} (?:(?:me|us|a|an|the|my|our) )*${bookingObjectsEn})\b`);
const personVi = /(?:toi|minh|em|anh|chi|tui minh|tui|chung toi|chung minh)/.source;
const helpCueVi = `(?:giup|ho|gium)(?: ${personVi})? `;
const helpVi = `(?:${helpCueVi})?`;
const numberVi = /(?:mot|hai|ba|bon|nam|sau|bay|tam|chin|muoi|\d+)/.source;
const bookingVerbsVi = /(?:goi|dat|keu|book)/.source;
const changeVerbsVi = /(?:huy|doi)/.source;
const bookingObjectsVi = /(?:tho|nguoi|xe|taxi|grab|ben giao hang|nha cung cap|cua hang|do an|nuoc|hang|mon|ve|lich|cho|phong|ban)/.source;
const changeObjectsVi = /(?:ve|lich hen|phong)/.source;
const actionVi = new RegExp(`\\b${bookingVerbsVi} ${helpVi}(?:${numberVi} )?(?:(?:chiec|nguoi|chai|phan|suat) )?${bookingObjectsVi}\\b`);
const orderForDeliveryVi = new RegExp(`\\bdat ${helpVi}${numberVi} [^.!?\\n]{1,70}\\bgiao (?:toi|den|ve)\\b`);
const changeBookingVi = new RegExp(`\\b(?:${changeVerbsVi} ${helpVi}${changeObjectsVi}|huy ${helpCueVi}lich kham)\\b`);
const topUpAmountVi = /(?:\d+(?:[.,]\d+)?(?: ?(?:k|nghin|ngan|dong|d))? )?/.source;
const mobileTopUpVi = new RegExp(
    `\\bnap (?:${helpCueVi}${topUpAmountVi}(?:tien )?dien thoai|${topUpAmountVi}(?:tien )?dien thoai (?:giup|ho|gium) ${personVi})\\b`,
);
const delegatePartyVi = new RegExp(`\\b(?:nho(?: ${personVi})? )?(?:goi|dat|keu) ${helpVi}(?:ben|phia) (?!canh\\b|trai\\b|phai\\b|tren\\b|duoi\\b|trong\\b|ngoai\\b|doi dien\\b)[a-z0-9]+\\b`);
const messageEn = /^(?:(?:please|help me) )?(?:text|message|reply)\b/;
const messageVi = /^(?:(?:hay|lam on|giup(?: (?:toi|minh|em|anh|chi))?) )?(?:nhan(?: tin)?|viet (?:tin(?: nhan)?|loi nhan|thu)|tra loi)\b/;
// Require a sending verb, a message object, and a recipient phrase in the same clause.
const sendMessageVi = /^(?:(?:hay|lam on|giup(?: (?:toi|minh|em|anh|chi))?|(?:toi|minh|em|anh|chi) (?:muon|can)) )?(?:(?:gui|chuyen)\s+(?:(?:mot|cac|nhung|tat ca|loi)\s+){0,3}(?:tin nhan|tin|thong bao|email|thu|sms|zalo|messenger)(?:\s*\/\s*(?:sms|zalo|messenger))*|(?:nhan|ban)\s+tin)\b[^.!?\n]{0,80}\b(?:cho|den|toi)\s+[a-z0-9]+/;
const sendMessageEn = /^(?:(?:please|help me|could you|can you|(?:i|we) (?:want|need|would like) to) )?(?:send|forward)\s+(?:(?:a|an|the|this|these|all|my|our)\s+){0,3}(?:messages?|texts?|notifications?|emails?|letters?)\b[^.!?\n]{0,80}\bto\s+[a-z0-9]+/;
const partyInformationVi = /^(?:(?:toi|minh|em|anh|chi) )?(?:(?:can|muon|hay|lam on) )?(?:so sanh|(?:lap )?bao gia|liet ke|ghi chu)\b/;

// Allow the wider object phrase in requests with a direct verb or an explicit cue
// after background. The gap must stay inside the object phrase.
function directRequestLead(cue: string): string {
    return String.raw`(?:^(?:${cue})?|[.!?,;\n] *(?:${cue}))`;
}

const cueEn = /please |(?:can|could|would|will) you (?:please )?|help me (?:to )?|(?:i|we) (?:need|want|would like) you to /.source;
const numberEn = /(?:one|two|three|four|five|six|seven|eight|nine|ten|\d+)/.source;
const objectLeadEn = `(?:(?:me|us) )?(?:(?:a|an|the|my|our) )?(?:${numberEn} )?`;
const modifiersEn = /(?:(?!(?:and|as|at|about|before|by|for|from|how|if|in|into|of|on|or|that|to|when|where|whether|with)\b)[a-z0-9]+(?:-[a-z0-9]+)* ){0,3}/.source;
const objectPhraseEn = `${objectLeadEn}${modifiersEn}`;
// A finite verb after the noun can make it the subject of a statement.
const eventPredicateEn = / (?:am|are|is|was|were|have|has|had|begins?|began|end(?:s|ed)?|happen(?:s|ed)?|last(?:s|ed)?|meets?|met|start(?:s|ed)?|takes? place|took place)\b/.source;
const directActionEn = new RegExp(
    `${directRequestLead(cueEn)}(?:`
    + `${bookingVerbsEn} ${objectPhraseEn}(?:${bookingObjectsEn}|seats?)`
    + `|call ${objectPhraseEn}${callObjectsEn}`
    + `|order ${objectPhraseEn}(?:food|meals?|pizzas?|takeout))\\b(?!${eventPredicateEn})`,
);

const objectCueVi = `(?:cho ${personVi} |${helpCueVi})`;
const cueVi = `hay |lam on |ban co the |nho(?: (?:${personVi}|ban))? |giup(?: ${personVi})? `
    + `|(?=(?:${bookingVerbsVi}|${changeVerbsVi}) ${objectCueVi})`;
const objectLeadVi = `(?:${objectCueVi})?(?:${numberVi} )?(?:(?:chiec|nguoi|chai|phan|suat) )?`;
// Attribute names and clause connectors cannot modify a bookable object here.
const objectBoundaryVi = /(?:cau hoi|cho|cua|de|den|gia|hoac|khi|la|mat khau|mau|moi nguoi|tai|ten|trong|tu|va|ve|voi)/.source;
const modifiersVi = String.raw`(?:(?!${objectBoundaryVi}\b)[a-z0-9]+(?:-[a-z0-9]+)* ){0,3}`;
const howQuestionVi = /[^.!?,;\n]*\b(?:the nao|lam sao|bang cach nao)\b/.source;
const objectPhraseVi = `(?!${howQuestionVi})${objectLeadVi}${modifiersVi}`;
const directActionVi = new RegExp(
    `${directRequestLead(cueVi)}(?:`
    + `${bookingVerbsVi} ${objectPhraseVi}${bookingObjectsVi}`
    + `|${changeVerbsVi} ${objectPhraseVi}${changeObjectsVi})\\b`,
);

const selfReminder = /^(?:(?:hay|lam on|co cach nao(?: de)?|lam sao(?: de)?) )?nhac (?:toi|minh|em|anh|chi)\b|^(?:please )?remind me\b/;
const reminderContinuation = /[.!?;:\n,]+\s*|\s+(?:va|voi|roi|and(?: then)?|then)\s+/;
const selfPerformed = /^(?:de |to )?(?:toi|minh|em|anh|chi|i) (?:tu |se |will )?|^(?:de )?(?:tu )(?!dong\b)/;
const delegated = /\b(?:giup|ho|gium|cho) (?:toi|minh|em|anh|chi)\b|\b(?:please|can you|could you|for me)\b/;
const serviceOrPayment = new RegExp(
    `^(?:(?:hay|please) )?(?:goi (?:dien )?cho (?:tho|ben|nha cung cap)|chuyen khoan|(?:thanh toan|tra) ${helpVi}(?:tien|hoa don|khoan no|phi)`
    + '|transfer (?:the |my )?(?:money|funds)|pay (?:the |my |our )?(?:bill|invoice|balance))\\b',
);
const personalCall = /^(?:goi (?:dien )?cho (?:con|bo|cha|me|ong|ba)\b|call my (?:child|son|daughter|father|mother|parents?)\b)/;
const productWritingVi = new RegExp(
    `^(?:(?:toi|minh|em|anh|chi|tui) (?:can|muon) |(?:hay|lam on|giup(?: ${personVi})?|nho(?: ${personVi})?) )?`
    + `(?:viet|soan|lap|tao|thiet ke|xay dung|sua|cap nhat|ra|kiem tra|danh gia|xem lai) (?:giup ${personVi} )?(?:mot |ban |mau )*`
    + '(?:yeu cau|mo ta|dac ta|giao dien|thong bao|chinh sach|quy trinh|tai lieu|chuc nang|tinh nang|trang|web|website|ung dung|phan mem|he thong)\\b',
);
const productWritingEn = /^(?:(?:please |help me (?:to )?|(?:i|we) (?:want|need) to ))?(?:write|draft|design|build|fix|update|review|audit) (?:(?:a|an|the|my|our) )?(?:specification|requirements?|interface|error message|privacy policy|policy|feature|website|page|app|application|software|system)\b/;
const followUpAction = /[.!?;\n]+\s*|\s+(?:roi|dong thoi|and then|then)\s+|\s+va\s+(?=(?:hay|lam on|nho|giup)\b)/;

export function isDirectMessageSendRequest(goal: string): boolean {
    const text = normalizeRequestText(goal);
    return sendMessageVi.test(text) || sendMessageEn.test(text);
}

export function homeSpecExternalRequest(goal: string, detail: string): 'action' | 'hazard' | null {
    if (hasPhysicalSafetyConcern(goal, detail)) return 'hazard';
    const description = normalizeRequestText(goal);
    // A direct send to a recipient takes precedence over generic deliverable detection.
    if (selfReminder.test(description)) {
        const remainder = description.replace(selfReminder, '');
        return remainder.split(reminderContinuation).some((part, index) => {
            const clause = part.trim().replace(/^(?:va|voi|roi|and(?: then)?|then)\s+/, '');
            const explicitlyDelegated = delegated.test(clause) || /^tu dong\b/.test(clause);
            // Unaccented booking terms can also match the recipient marker. A call to family
            // inside a reminder stays personal unless the user delegates it.
            if (personalCall.test(clause)) return explicitlyDelegated;
            return (index > 0 || explicitlyDelegated) && !selfPerformed.test(clause)
                && isExternalAction(clause.replace(/^tu dong\s+/, ''));
        }) ? 'action' : null;
    }
    return isExternalAction(description, goal.trim()) ? 'action' : null;
}

function isExternalAction(description: string, original = description): boolean {
    if (serviceOrPayment.test(description) || sendMessageVi.test(description) || sendMessageEn.test(description)) return true;
    if (productWritingVi.test(description) || productWritingEn.test(description)) {
        // Booking and sending can be feature names. Check a separate requested action
        // on its own so a real booking next to a writing request still stops.
        return description.split(followUpAction).slice(1).some(part => {
            const clause = part.trim();
            return [serviceOrPayment, sendMessageVi, sendMessageEn, directActionVi, directActionEn]
                .some(action => action.test(clause));
        });
    }
    if (isDocumentRequest(description) || messageEn.test(description) || messageVi.test(description) || partyInformationVi.test(description)
        || findHomeSpecDeliverable([original])) return false;
    return [actionEn, actionVi, orderForDeliveryVi, changeBookingVi, mobileTopUpVi, delegatePartyVi, directActionEn, directActionVi]
        .some(action => action.test(description));
}

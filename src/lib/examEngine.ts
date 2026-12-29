import { EXAM_BLUEPRINT_2025, SECTION_MAP, STUDY_TRACKS_IEC } from '../config/blueprint';
import type {
  ExamAttempt,
  OptionKey,
  QuestionGroup,
  RenderedSectionBlock,
  SectionType,
  StudyTrackId,
} from '../types/exam';

export interface SimpleAnswerLog {
  group_id: string;
  question_id: string;
  section_type: SectionType;
  is_correct: boolean;
  answered_at: string;
}

const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];

export function getTodayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function computeStreak(dates: string[]): { current: number; longest: number } {
  const unique = Array.from(new Set(dates)).sort();
  if (unique.length === 0) return { current: 0, longest: 0 };

  let longest = 1;
  let run = 1;
  for (let i = 1; i < unique.length; i++) {
    const prev = new Date(unique[i - 1] + 'T00:00:00');
    const curr = new Date(unique[i] + 'T00:00:00');
    const diffDays = Math.round((curr.getTime() - prev.getTime()) / 86400000);
    if (diffDays === 1) {
      run++;
      if (run > longest) longest = run;
    } else if (diffDays > 1) {
      run = 1;
    }
  }

  const today = new Date(getTodayISO() + 'T00:00:00');
  const last = new Date(unique[unique.length - 1] + 'T00:00:00');
  const gapFromToday = Math.round((today.getTime() - last.getTime()) / 86400000);
  if (gapFromToday > 1) return { current: 0, longest };

  let current = 1;
  for (let i = unique.length - 1; i > 0; i--) {
    const prev = new Date(unique[i - 1] + 'T00:00:00');
    const curr = new Date(unique[i] + 'T00:00:00');
    const diffDays = Math.round((curr.getTime() - prev.getTime()) / 86400000);
    if (diffDays === 1) current++;
    else break;
  }
  return { current, longest };
}

export function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function shuffleOptionMap(
  options: Record<OptionKey, string>,
  correctAnswer: OptionKey
): {
  options: Record<OptionKey, string>;
  correctAnswer: OptionKey;
  keyMap: Record<OptionKey, OptionKey>;
} {
  const perm = shuffleArray(OPTION_KEYS);
  const nextOptions = {} as Record<OptionKey, string>;
  const keyMap = {} as Record<OptionKey, OptionKey>;
  perm.forEach((oldKey, idx) => {
    const newKey = OPTION_KEYS[idx];
    nextOptions[newKey] = options[oldKey];
    keyMap[oldKey] = newKey;
  });
  return {
    options: nextOptions,
    correctAnswer: keyMap[correctAnswer],
    keyMap,
  };
}

/** Find group IDs whose latest recorded answer(s) include at least one wrong question */
export function getActiveWrongGroupIds(logs: SimpleAnswerLog[]): Set<string> {
  // Latest status per question_id
  const latestByQuestion = new Map<string, SimpleAnswerLog>();
  for (const log of logs) {
    const prev = latestByQuestion.get(log.question_id);
    if (!prev || log.answered_at >= prev.answered_at) {
      latestByQuestion.set(log.question_id, log);
    }
  }
  const wrongGroups = new Set<string>();
  for (const log of latestByQuestion.values()) {
    if (!log.is_correct) {
      wrongGroups.add(log.group_id);
    }
  }
  return wrongGroups;
}

export function smartPickGroups(
  candidates: QuestionGroup[],
  count: number,
  userLogs: SimpleAnswerLog[]
): QuestionGroup[] {
  if (candidates.length <= count) return shuffleArray(candidates);

  const seenGroups = new Set(userLogs.map((l) => l.group_id));
  const wrongGroups = getActiveWrongGroupIds(userLogs);

  const unseen = shuffleArray(candidates.filter((g) => !seenGroups.has(g.id)));
  const previouslyWrong = shuffleArray(
    candidates.filter((g) => seenGroups.has(g.id) && wrongGroups.has(g.id))
  );
  const mastered = shuffleArray(
    candidates.filter((g) => seenGroups.has(g.id) && !wrongGroups.has(g.id))
  );

  return [...unseen, ...previouslyWrong, ...mastered].slice(0, count);
}

export function renderSectionGroups(
  sectionType: SectionType,
  chosenGroups: QuestionGroup[],
  startQuestionNumber: number,
  shuffleOptionsFlag: boolean
) {
  let qNum = startQuestionNumber;
  const renderedGroups = chosenGroups.map((g) => {
    let renderedPassage = g.passage_html;
    let sharedOptions = g.shared_options ? { ...g.shared_options } : null;
    let sharedKeyMap: Record<OptionKey, OptionKey> | null = null;

    if (sectionType === 'removed_phrases' && sharedOptions && shuffleOptionsFlag) {
      const res = shuffleOptionMap(sharedOptions, 'A');
      sharedOptions = res.options;
      sharedKeyMap = res.keyMap;
    }

    const sortedQs = [...g.questions].sort((a, b) => a.order_in_group - b.order_in_group);
    const renderedQuestions = sortedQs.map((q, idx) => {
      const assignedNum = qNum++;
      const placeholder = `{{${idx + 1}}}`;
      if (renderedPassage && renderedPassage.includes(placeholder)) {
        renderedPassage = renderedPassage
          .split(placeholder)
          .join(`<span class="exam-blank-badge">(${assignedNum}) ______</span>`);
      }

      let prompt = q.prompt;
      if (prompt.includes(placeholder)) {
        prompt = prompt.split(placeholder).join(`(${assignedNum})`);
      }

      let options = q.options ? { ...q.options } : null;
      let correctAnswer: OptionKey = q.correct_answer;

      if (sectionType === 'removed_phrases' && sharedKeyMap) {
        correctAnswer = sharedKeyMap[q.correct_answer];
      } else if (options && shuffleOptionsFlag && q.shuffle_options !== false) {
        const shuffled = shuffleOptionMap(options, q.correct_answer);
        options = shuffled.options;
        correctAnswer = shuffled.correctAnswer;
      }

      return {
        question_number: assignedNum,
        question_id: q.id,
        group_id: g.id,
        section_type: sectionType,
        order_in_group: q.order_in_group,
        prompt,
        options,
        correct_answer: correctAnswer,
        explanation: q.explanation,
      };
    });

    return {
      group_id: g.id,
      source_exam: g.source_exam,
      sub_type: g.sub_type,
      media_url: g.media_url,
      notice_box: g.notice_box,
      passage_html: renderedPassage,
      passage_title: g.passage_title,
      passage_genre: g.passage_genre,
      shared_options: sharedOptions,
      questions: renderedQuestions,
    };
  });

  return { renderedGroups, nextQuestionNumber: qNum };
}

export function buildRandomFullExamSections(
  allGroups: QuestionGroup[],
  userLogs: SimpleAnswerLog[],
  shuffleOptionsFlag: boolean
): { sections: RenderedSectionBlock[]; totalQuestions: number } {
  const sections: RenderedSectionBlock[] = [];
  let qCounter = 1;

  for (const slot of EXAM_BLUEPRINT_2025) {
    const allInSection = allGroups.filter((g) => g.section_type === slot.section_type);
    let chosen: QuestionGroup[] = [];

    if (slot.sub_slots && slot.sub_slots.length > 0) {
      for (const sub of slot.sub_slots) {
        const subCandidates = allInSection.filter((g) => g.sub_type === sub.sub_type);
        chosen.push(...smartPickGroups(subCandidates, sub.count, userLogs));
      }
      if (chosen.length < slot.blueprint_groups) {
        const chosenIds = new Set(chosen.map((c) => c.id));
        const fallback = allInSection.filter((g) => !chosenIds.has(g.id));
        chosen.push(...smartPickGroups(fallback, slot.blueprint_groups - chosen.length, userLogs));
      }
    } else {
      chosen = smartPickGroups(allInSection, slot.blueprint_groups, userLogs);
    }

    const startQ = qCounter;
    const { renderedGroups, nextQuestionNumber } = renderSectionGroups(
      slot.section_type,
      chosen,
      qCounter,
      shuffleOptionsFlag
    );
    qCounter = nextQuestionNumber;

    sections.push({
      section_type: slot.section_type,
      part_number: slot.part_number,
      title_vi: slot.title_vi,
      instruction_en: slot.instruction_en,
      start_q: startQ,
      end_q: qCounter - 1,
      groups: renderedGroups,
    });
  }

  return { sections, totalQuestions: qCounter - 1 };
}

export function buildTrackPracticeSections(
  allGroups: QuestionGroup[],
  userLogs: SimpleAnswerLog[],
  trackId: StudyTrackId
): { sections: RenderedSectionBlock[]; totalQuestions: number; title: string; duration_minutes: number } {
  const track = STUDY_TRACKS_IEC.find((t) => t.id === trackId);
  if (!track) {
    throw new Error('Phân khu học tập không hợp lệ');
  }
  if (trackId === 'mock_exam') {
    const full = buildRandomFullExamSections(allGroups, userLogs, true);
    return {
      ...full,
      title: 'Đề thi tổng hợp vào 10',
      duration_minutes: 60,
    };
  }

  const sections: RenderedSectionBlock[] = [];
  let qCounter = 1;

  for (const plan of track.drillPlan) {
    const slot = SECTION_MAP[plan.section_type];
    const allInSection = allGroups.filter((g) => g.section_type === plan.section_type);
    let chosen: QuestionGroup[] = [];

    if (slot.sub_slots && slot.sub_slots.length > 0 && plan.groups === slot.blueprint_groups) {
      for (const sub of slot.sub_slots) {
        const subCandidates = allInSection.filter((g) => g.sub_type === sub.sub_type);
        chosen.push(...smartPickGroups(subCandidates, sub.count, userLogs));
      }
      if (chosen.length < plan.groups) {
        const chosenIds = new Set(chosen.map((c) => c.id));
        const fallback = allInSection.filter((g) => !chosenIds.has(g.id));
        chosen.push(...smartPickGroups(fallback, plan.groups - chosen.length, userLogs));
      }
    } else {
      chosen = smartPickGroups(allInSection, plan.groups, userLogs);
    }

    if (chosen.length === 0) continue;
    const startQ = qCounter;
    const { renderedGroups, nextQuestionNumber } = renderSectionGroups(
      plan.section_type,
      chosen,
      qCounter,
      true
    );
    qCounter = nextQuestionNumber;

    sections.push({
      section_type: slot.section_type,
      part_number: slot.part_number,
      title_vi: slot.title_vi,
      instruction_en: slot.instruction_en,
      start_q: startQ,
      end_q: qCounter - 1,
      groups: renderedGroups,
    });
  }

  return {
    sections,
    totalQuestions: qCounter - 1,
    title: `Combo: ${track.title}`,
    duration_minutes: track.duration_minutes,
  };
}

export function buildWrongReviewSections(
  allGroups: QuestionGroup[],
  userLogs: SimpleAnswerLog[],
  maxGroups = 10
): { sections: RenderedSectionBlock[]; totalQuestions: number } {
  const wrongIds = getActiveWrongGroupIds(userLogs);
  const wrongGroups = shuffleArray(allGroups.filter((g) => wrongIds.has(g.id))).slice(0, maxGroups);

  const sections: RenderedSectionBlock[] = [];
  let qCounter = 1;

  for (const slot of EXAM_BLUEPRINT_2025) {
    const inSlot = wrongGroups.filter((g) => g.section_type === slot.section_type);
    if (inSlot.length === 0) continue;
    const startQ = qCounter;
    const { renderedGroups, nextQuestionNumber } = renderSectionGroups(
      slot.section_type,
      inSlot,
      qCounter,
      true
    );
    qCounter = nextQuestionNumber;
    sections.push({
      section_type: slot.section_type,
      part_number: slot.part_number,
      title_vi: slot.title_vi,
      instruction_en: slot.instruction_en,
      start_q: startQ,
      end_q: qCounter - 1,
      groups: renderedGroups,
    });
  }

  return { sections, totalQuestions: qCounter - 1 };
}

export function gradeAttempt(
  attempt: ExamAttempt,
  answers: Record<string, OptionKey>,
  timeSpentSeconds: number
) {
  let correctCount = 0;
  const sectionStats: Record<string, { section_type: SectionType; correct: number; total: number }> =
    {};
  const nowIso = new Date().toISOString();
  const newLogs: Array<{
    attempt_id: string;
    user_id: string;
    group_id: string;
    question_id: string;
    section_type: SectionType;
    selected_option: OptionKey | null;
    is_correct: boolean;
    answered_at: string;
  }> = [];

  for (const sec of attempt.sections) {
    if (!sectionStats[sec.section_type]) {
      sectionStats[sec.section_type] = {
        section_type: sec.section_type,
        correct: 0,
        total: 0,
      };
    }
    for (const g of sec.groups) {
      for (const q of g.questions) {
        const selected = answers[String(q.question_number)] || null;
        const isCorrect = selected === q.correct_answer;
        sectionStats[sec.section_type].total += 1;
        if (isCorrect) {
          correctCount += 1;
          sectionStats[sec.section_type].correct += 1;
        }
        newLogs.push({
          attempt_id: attempt.id,
          user_id: attempt.user_id,
          group_id: g.group_id,
          question_id: q.question_id,
          section_type: sec.section_type,
          selected_option: selected,
          is_correct: isCorrect,
          answered_at: nowIso,
        });
      }
    }
  }

  const score_10 =
    attempt.total_questions > 0
      ? Math.round((correctCount / attempt.total_questions) * 10 * 100) / 100
      : 0;

  return {
    correctCount,
    score_10,
    sectionStats,
    newLogs,
    submitted_at: nowIso,
    time_spent_seconds: timeSpentSeconds,
  };
}

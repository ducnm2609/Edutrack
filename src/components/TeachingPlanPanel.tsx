import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookMarked,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CopyPlus,
  History,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import type {
  AttendanceSession,
  LessonSessionLog,
  TeachingPlanItem,
} from '../types/school';
import { formatDateVi } from '../utils/academics';
import {
  getLocalizedDayLabel,
  getLocalizedSessionLabel,
  type Language,
} from '../utils/i18n';
import {
  getVnDayOfWeek,
  makeScheduledSessionKey,
  type ScheduledSessionOption,
} from '../utils/schedules';
import {
  formatTeachingPlanForLessonInput,
  getTeachingPlanContext,
} from '../utils/teachingPlans';

interface TeachingPlanPanelProps {
  classId: string;
  className: string;
  selectedDate: string;
  selectedSession: AttendanceSession;
  teachingPlans: TeachingPlanItem[];
  lessonLogs: LessonSessionLog[];
  scheduledDateOptions: ScheduledSessionOption[];
  canEditLessonContent: boolean;
  onApplyPlanToLessonContent: (formattedContent: string) => void;
  onSelectSession?: (date: string, session: AttendanceSession) => void;
}

function formatPlanDateHeading(
  date: string,
  session: AttendanceSession,
  lang: Language,
): string {
  const dow = getVnDayOfWeek(date);
  const dayText = dow ? getLocalizedDayLabel(dow, lang) : '';
  const sessText = getLocalizedSessionLabel(session, lang).toLowerCase();
  return `${dayText ? `${dayText}, ` : ''}${formatDateVi(date)} · ${sessText}`;
}

export function TeachingPlanPanel({
  classId,
  className,
  selectedDate,
  selectedSession,
  teachingPlans,
  lessonLogs,
  scheduledDateOptions,
  canEditLessonContent,
  onApplyPlanToLessonContent,
  onSelectSession,
}: TeachingPlanPanelProps) {
  const { lang, t } = useLanguage();
  const [showFullRoadmap, setShowFullRoadmap] = useState(false);

  const planContext = useMemo(
    () =>
      getTeachingPlanContext(
        teachingPlans,
        classId,
        selectedDate,
        selectedSession,
      ),
    [teachingPlans, classId, selectedDate, selectedSession],
  );

  const scheduledKeys = useMemo(
    () => new Set(scheduledDateOptions.map((opt) => opt.key)),
    [scheduledDateOptions],
  );

  const loggedKeys = useMemo(() => {
    const keys = new Set<string>();
    for (const log of lessonLogs) {
      if (log.classId === classId && log.lessonContent.trim().length > 0) {
        keys.add(makeScheduledSessionKey(log.date, log.session));
      }
    }
    return keys;
  }, [lessonLogs, classId]);

  const { currentPlan, previousPlan, nextPlan, allPlans } = planContext;
  const activeTextbook =
    currentPlan?.textbook ?? nextPlan?.textbook ?? allPlans[0]?.textbook ?? '';

  const canJumpToPlan = (plan: TeachingPlanItem) =>
    Boolean(
      onSelectSession &&
        scheduledKeys.has(makeScheduledSessionKey(plan.date, plan.session)),
    );

  return (
    <div
      data-testid="teaching-plan-panel"
      className="rounded-2xl border border-blue-200/80 bg-blue-50/40 p-4 space-y-3.5"
    >
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-blue-800 text-white flex items-center justify-center shrink-0 mt-0.5">
            <BookMarked className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h3 className="text-sm font-semibold text-slate-900">
                {t('tp.heading', { name: className })}
              </h3>
              {activeTextbook && (
                <span className="text-xs font-medium text-blue-800">
                  {t('tp.textbook', { book: activeTextbook })}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 mt-0.5">{t('tp.subtitle')}</p>
          </div>
        </div>

        {allPlans.length > 0 && (
          <button
            type="button"
            aria-expanded={showFullRoadmap}
            onClick={() => setShowFullRoadmap((prev) => !prev)}
            className="min-h-[36px] px-3 py-1.5 rounded-xl border border-blue-200 bg-white hover:bg-blue-50 text-blue-900 text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <span>
              {showFullRoadmap
                ? t('tp.collapseRoadmap')
                : t('tp.expandRoadmap', { count: allPlans.length })}
            </span>
            {showFullRoadmap ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        )}
      </div>

      {/* Main 2-Column Pacing Comparison: Current Session vs Next/Previous Week */}
      {allPlans.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 text-xs text-slate-600">
          {t('tp.emptyClass', { name: className })}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          {/* Current Selected Session Plan */}
          <div className="lg:col-span-7 bg-white border border-blue-200 rounded-xl p-3.5 sm:p-4 flex flex-col justify-between gap-3">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-blue-800">
                  {currentPlan
                    ? `${t('tp.selectedSession')} · ${currentPlan.weekLabel}`
                    : t('tp.selectedSession')}
                  {selectedDate && (
                    <span className="font-normal text-slate-500">
                      {' '}
                      ({formatPlanDateHeading(selectedDate, selectedSession, lang)})
                    </span>
                  )}
                </div>
                {currentPlan && (
                  <span className="font-mono text-xs font-bold text-blue-900 bg-blue-50 border border-blue-200 rounded-lg px-2 py-0.5 whitespace-nowrap">
                    {currentPlan.pageRange}
                  </span>
                )}
              </div>

              {currentPlan ? (
                <>
                  <div className="text-sm font-bold text-slate-900 leading-snug">
                    {currentPlan.lessonTitle}
                  </div>
                  {currentPlan.objectives && (
                    <p className="text-xs text-slate-600 leading-relaxed">
                      <span className="font-semibold text-slate-700">
                        {t('tp.objectivesLabel')}
                      </span>{' '}
                      {currentPlan.objectives}
                    </p>
                  )}
                </>
              ) : (
                <p className="text-xs text-slate-600 leading-relaxed">
                  {t('tp.noPlanForDate', {
                    date: selectedDate ? formatDateVi(selectedDate) : '—',
                  })}
                </p>
              )}
            </div>

            {currentPlan && canEditLessonContent && (
              <div className="pt-2.5 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <span className="text-[11px] text-slate-500 leading-relaxed">
                  {t('tp.applyHint')}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onApplyPlanToLessonContent(formatTeachingPlanForLessonInput(currentPlan))
                  }
                  className="w-full sm:w-auto min-h-[36px] px-3 py-1.5 rounded-lg bg-blue-800 hover:bg-blue-900 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
                >
                  <CopyPlus className="w-3.5 h-3.5" />
                  <span>{t('tp.applyButton')}</span>
                </button>
              </div>
            )}
          </div>

          {/* Pacing Context: Next Session / Next Week + Previous Session */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-3.5 sm:p-4 flex flex-col justify-between gap-3">
            {/* Next Week / Next Session */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-emerald-800 inline-flex items-center gap-1">
                  <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {nextPlan
                      ? `${t('tp.nextSession')} · ${nextPlan.weekLabel}`
                      : t('tp.nextSession')}
                  </span>
                </div>
                {nextPlan && (
                  <span className="font-mono text-xs font-semibold text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-lg px-2 py-0.5 whitespace-nowrap">
                    {nextPlan.pageRange}
                  </span>
                )}
              </div>

              {nextPlan ? (
                <>
                  <div className="text-xs text-slate-500">
                    {formatPlanDateHeading(nextPlan.date, nextPlan.session, lang)}
                  </div>
                  <div className="text-xs sm:text-sm font-semibold text-slate-900 leading-snug">
                    {nextPlan.lessonTitle}
                  </div>
                  {nextPlan.objectives && (
                    <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {nextPlan.objectives}
                    </p>
                  )}
                  {canJumpToPlan(nextPlan) && (
                    <button
                      type="button"
                      onClick={() => onSelectSession?.(nextPlan.date, nextPlan.session)}
                      className="text-xs font-semibold text-blue-800 hover:underline pt-0.5 inline-flex items-center gap-1"
                    >
                      <span>{t('tp.jumpToSession')}</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  )}
                </>
              ) : (
                <p className="text-xs text-slate-500">{t('tp.lastSessionNote')}</p>
              )}
            </div>

            {/* Previous Session Reference */}
            {previousPlan && (
              <div className="pt-2.5 border-t border-slate-100 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px] text-slate-500">
                  <span className="inline-flex items-center gap-1 font-medium text-slate-600">
                    <History className="w-3 h-3 text-slate-400" />
                    {t('tp.prevSession')} · {previousPlan.weekLabel} ({formatDateVi(previousPlan.date).slice(0, 5)})
                  </span>
                  <span className="font-mono font-semibold text-slate-700">
                    {previousPlan.pageRange}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-700">
                  <span className="truncate">{previousPlan.lessonTitle}</span>
                  {loggedKeys.has(
                    makeScheduledSessionKey(previousPlan.date, previousPlan.session),
                  ) && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 whitespace-nowrap shrink-0">
                      <CheckCircle2 className="w-3 h-3" />
                      {t('tp.taughtBadge')}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Expandable Full Multi-Week Teaching Plan Schedule */}
      {showFullRoadmap && allPlans.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-800">
              {t('tp.roadmapTitle', { count: allPlans.length })}
            </span>
            <span className="text-slate-500 hidden sm:inline">{t('tp.roadmapHint')}</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 bg-slate-50/50">
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                    {t('tp.colWeekDate')}
                  </th>
                  <th className="py-2.5 px-3 font-semibold">{t('tp.colLesson')}</th>
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                    {t('tp.colPages')}
                  </th>
                  <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                    {t('tp.colStatus')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {allPlans.map((plan) => {
                  const isCurrent =
                    plan.date === selectedDate && plan.session === selectedSession;
                  const isLogged = loggedKeys.has(
                    makeScheduledSessionKey(plan.date, plan.session),
                  );
                  const jumpable = canJumpToPlan(plan);

                  return (
                    <tr
                      key={plan.id}
                      className={isCurrent ? 'bg-blue-50/70' : 'hover:bg-slate-50/80'}
                    >
                      <td className="py-2.5 px-3 whitespace-nowrap align-top">
                        <div className="font-semibold text-slate-900">{plan.weekLabel}</div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {formatDateVi(plan.date)} · {getLocalizedSessionLabel(plan.session, lang)}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 align-top min-w-[220px]">
                        <div className="font-semibold text-slate-900">{plan.lessonTitle}</div>
                        {plan.objectives && (
                          <div className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">
                            {plan.objectives}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-semibold text-blue-900 whitespace-nowrap align-top">
                        {plan.pageRange}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap align-top">
                        <div className="flex flex-col items-start gap-1">
                          {isCurrent ? (
                            <span className="font-semibold text-blue-800">
                              {t('tp.statusCurrent')}
                            </span>
                          ) : isLogged ? (
                            <span className="font-semibold text-emerald-700 inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {t('tp.statusLogged')}
                            </span>
                          ) : (
                            <span className="text-slate-500">{t('tp.statusUpcoming')}</span>
                          )}
                          {!isCurrent && jumpable && (
                            <button
                              type="button"
                              onClick={() => onSelectSession?.(plan.date, plan.session)}
                              className="text-[11px] font-semibold text-blue-800 hover:underline"
                            >
                              {t('tp.pickThisSession')}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from 'react';
import { DeleteConfirmModal } from './components/DeleteConfirmModal';
import { GradeFormModal } from './components/GradeFormModal';
import { Header } from './components/Header';
import { ToastRegion } from './components/Toast';
import { IconAlertCircle, IconRefresh } from './components/icons';
import { loadGradebook, writeGradebook } from './data/storage';
import {
  ALL_CLASSES,
  ALL_LEVELS,
  effectiveClassFilter,
  getClassOptions,
  recordMatchesCriteria,
} from './domain/query';
import {
  createGradeRecord,
  removeGradeRecord,
  updateGradeRecord,
} from './domain/records';
import {
  DEFAULT_SORT,
  type GradeFormValues,
  type GradeLevel,
  type GradeRecord,
  type SortOption,
} from './domain/types';
import {
  hasFormErrors,
  toGradeDraft,
  validateGradeForm,
} from './domain/validation';
import { useHashRoute } from './hooks/useHashRoute';
import { useToast } from './hooks/useToast';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { GradesPage } from './pages/GradesPage';

type ModalState =
  | { type: 'form'; mode: 'create' }
  | { type: 'form'; mode: 'edit'; recordId: string }
  | { type: 'delete'; recordId: string };

function createRecordId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `grade-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function App() {
  const { route, navigate } = useHashRoute();
  const { toast, showToast } = useToast();

  const [initialLoad] = useState(() => loadGradebook());
  const [records, setRecords] = useState<GradeRecord[]>(() =>
    initialLoad.ok ? initialLoad.records : [],
  );
  const [loadError, setLoadError] = useState<string | null>(() =>
    initialLoad.ok ? null : initialLoad.error,
  );

  const [query, setQuery] = useState('');
  const [classFilter, setClassFilter] = useState<string>(ALL_CLASSES);
  const [levelFilter, setLevelFilter] = useState<GradeLevel | typeof ALL_LEVELS>(ALL_LEVELS);
  const [sort, setSort] = useState<SortOption>(DEFAULT_SORT);
  const [modal, setModal] = useState<ModalState | null>(null);
  const [highlightId, setHighlightId] = useState<string | null>(null);

  const mainRef = useRef<HTMLElement>(null);
  const highlightTimerRef = useRef<number | undefined>(undefined);

  const classOptions = useMemo(() => getClassOptions(records), [records]);
  const activeClassFilter = effectiveClassFilter(classFilter, classOptions);

  // 选中的班级因编辑或删除而不复存在时，自动回退到“全部班级”。
  useEffect(() => {
    if (classFilter !== activeClassFilter) setClassFilter(activeClassFilter);
  }, [classFilter, activeClassFilter]);

  // 记录在弹窗之外消失（极端情况）时关闭相关弹窗，避免悬空状态。
  useEffect(() => {
    if (!modal) return;
    if (modal.type === 'delete' && !records.some((record) => record.id === modal.recordId)) {
      setModal(null);
    }
    if (
      modal.type === 'form' &&
      modal.mode === 'edit' &&
      !records.some((record) => record.id === modal.recordId)
    ) {
      setModal(null);
    }
  }, [modal, records]);

  useEffect(() => {
    document.title =
      route === 'grades' ? '成绩管理 · 青笺成绩簿' : '统计分析 · 青笺成绩簿';
  }, [route]);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [route]);

  // 新增成功后：滚动到新记录并短暂高亮（减少动效模式下为静态高亮、即时定位）。
  useEffect(() => {
    if (!highlightId || route !== 'grades') return undefined;

    const locate = window.setTimeout(() => {
      const nodes = Array.from(document.querySelectorAll<HTMLElement>('[data-record-id]'));
      const target = nodes.find(
        (node) => node.dataset.recordId === highlightId && node.getClientRects().length > 0,
      );
      if (target) {
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        target.scrollIntoView({
          behavior: reduceMotion ? 'auto' : 'smooth',
          block: 'center',
        });
      }
    }, 60);

    window.clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightId((current) => (current === highlightId ? null : current));
    }, 3000);

    return () => {
      window.clearTimeout(locate);
    };
  }, [highlightId, route]);

  useEffect(
    () => () => {
      window.clearTimeout(highlightTimerRef.current);
    },
    [],
  );

  const closeModal = useCallback(() => setModal(null), []);
  const handleOpenCreate = useCallback(() => {
    setModal({ type: 'form', mode: 'create' });
  }, []);
  const handleEdit = useCallback((recordId: string) => {
    setModal({ type: 'form', mode: 'edit', recordId });
  }, []);
  const handleDelete = useCallback((recordId: string) => {
    setModal({ type: 'delete', recordId });
  }, []);

  const handleOpenCreateFromAnalytics = useCallback(() => {
    navigate('grades');
    setModal({ type: 'form', mode: 'create' });
  }, [navigate]);

  const handleQueryChange = useCallback((value: string) => setQuery(value), []);
  const handleClassChange = useCallback((value: string) => setClassFilter(value), []);
  const handleLevelChange = useCallback(
    (value: GradeLevel | typeof ALL_LEVELS) => setLevelFilter(value),
    [],
  );
  const handleSortChange = useCallback((value: SortOption) => setSort(value), []);
  const handleClearFilters = useCallback(() => {
    setQuery('');
    setClassFilter(ALL_CLASSES);
    setLevelFilter(ALL_LEVELS);
    // 保留当前排序
  }, []);

  /** 先成功写入存储，再更新界面状态；失败时抛出可理解的错误，由弹窗保留输入并提示。 */
  const commitRecords = (next: GradeRecord[]) => {
    if (loadError) {
      throw new Error(
        '已保存的数据读取失败，为避免覆盖原始数据，当前无法写入。请先重试读取本地数据。',
      );
    }
    writeGradebook(next);
    setRecords(next);
  };

  let modalRecord: GradeRecord | null = null;
  if (modal?.type === 'delete') {
    modalRecord = records.find((record) => record.id === modal.recordId) ?? null;
  } else if (modal?.type === 'form' && modal.mode === 'edit') {
    modalRecord = records.find((record) => record.id === modal.recordId) ?? null;
  }

  const handleRetryLoad = () => {
    const result = loadGradebook();
    if (result.ok) {
      setRecords(result.records);
      setLoadError(null);
      showToast('已重新读取本地成绩数据');
    } else {
      setLoadError(result.error);
    }
  };

  const handleSave = (values: GradeFormValues) => {
    if (!modal || modal.type !== 'form') return;

    let existing: GradeRecord | null = null;
    if (modal.mode === 'edit') {
      existing = modalRecord;
      if (!existing) throw new Error('要修改的成绩记录不存在，可能已被删除。');
    }

    // 保存入口再次执行同一套校验，不信任弹窗里的临时状态。
    const errors = validateGradeForm(values, records, existing?.id ?? null);
    if (hasFormErrors(errors)) {
      throw new Error('表单内容未通过校验，请检查填写项后再保存。');
    }

    const draft = toGradeDraft(values);
    const now = new Date().toISOString();

    if (!existing) {
      const { records: next, record } = createGradeRecord(
        records,
        draft,
        createRecordId(),
        now,
      );
      commitRecords(next);

      const visible = recordMatchesCriteria(record, {
        query,
        className: activeClassFilter,
        level: levelFilter,
      });

      if (!visible) {
        setQuery('');
        setClassFilter(ALL_CLASSES);
        setLevelFilter(ALL_LEVELS);
        showToast('已添加，并已清除筛选以显示新记录');
      } else {
        showToast(`已添加 ${record.name}（${record.studentId}）的成绩`);
      }
      setHighlightId(record.id);
      setModal(null);
      return;
    }

    const { records: next, record } = updateGradeRecord(records, existing.id, draft, now);
    commitRecords(next);

    const nextClassOptions = getClassOptions(next);
    const nextEffectiveClass = effectiveClassFilter(classFilter, nextClassOptions);
    const stillVisible = recordMatchesCriteria(record, {
      query,
      className: nextEffectiveClass,
      level: levelFilter,
    });

    showToast(stillVisible ? '已保存修改' : '已保存，当前筛选下不再显示该记录');
    setModal(null);
  };

  const handleConfirmDelete = (target: GradeRecord) => {
    const next = removeGradeRecord(records, target.id);
    commitRecords(next);
    setModal(null);
    setHighlightId((current) => (current === target.id ? null : current));
    showToast(`已删除 ${target.name} 的成绩`);
  };

  const handleSkipToMain = (event: ReactMouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    mainRef.current?.focus({ preventScroll: true });
    mainRef.current?.scrollIntoView({ block: 'start' });
  };

  return (
    <>
      <a className="skip-link" href="#main-content" onClick={handleSkipToMain}>
        跳到主要内容
      </a>

      <Header route={route} />

      <main id="main-content" className="site-main" ref={mainRef} tabIndex={-1}>
        <div className="page-container">
          {loadError && (
            <div className="storage-banner" role="alert">
              <IconAlertCircle className="storage-banner-icon" width={20} height={20} />
              <div className="storage-banner-copy">
                <p className="storage-banner-title">成绩数据暂时无法读取</p>
                <p className="storage-banner-text">{loadError}</p>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-small"
                onClick={handleRetryLoad}
              >
                <IconRefresh width={16} height={16} />
                <span>重试读取</span>
              </button>
            </div>
          )}

          {route === 'grades' ? (
            <GradesPage
              records={records}
              query={query}
              classFilter={classFilter}
              levelFilter={levelFilter}
              sort={sort}
              highlightId={highlightId}
              onQueryChange={handleQueryChange}
              onClassChange={handleClassChange}
              onLevelChange={handleLevelChange}
              onSortChange={handleSortChange}
              onClearFilters={handleClearFilters}
              onOpenCreate={handleOpenCreate}
              onEdit={handleEdit}
              onDelete={handleDelete}
            />
          ) : (
            <AnalyticsPage
              records={records}
              onGoCreate={handleOpenCreateFromAnalytics}
            />
          )}
        </div>
      </main>

      {modal?.type === 'form' && (
        <GradeFormModal
          key={modal.mode === 'create' ? 'create' : `edit-${modal.recordId}`}
          mode={modal.mode}
          record={modal.mode === 'edit' ? modalRecord ?? undefined : undefined}
          records={records}
          existingClasses={classOptions}
          onClose={closeModal}
          onSave={handleSave}
        />
      )}

      {modal?.type === 'delete' && modalRecord && (
        <DeleteConfirmModal
          record={modalRecord}
          onClose={closeModal}
          onConfirm={handleConfirmDelete}
        />
      )}

      <ToastRegion toast={toast} />
    </>
  );
}

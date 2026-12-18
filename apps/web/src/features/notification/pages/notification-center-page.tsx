import { Bell, CheckCheck } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useLocation, useSearchParams } from 'react-router';
import { useMediaQuery } from '../../../shared/hooks/use-media-query';
import { useRemote } from '../../../shared/hooks/use-remote';
import { appointmentBackState } from '../../../shared/routes/appointment-back';
import { isSystemFailure } from '../../../shared/ui/error-variant';
import { PageLoadError } from '../../../shared/ui/page-load-error';
import { useAuth } from '../../auth';
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '../api/notification-api';
import {
  READ_FILTERS,
  type NotificationItem,
  type ReadFilter,
} from '../api/notification-types';
import { NotificationDetail } from '../center/notification-detail';
import { notificationLinkPath } from '../center/notification-links';
import { NotificationPagination } from '../center/notification-pagination';
import { NotificationRow } from '../center/notification-row';
import {
  CENTER_TEXT,
  EMPTY_TEXT,
  FILTER_LABELS,
  loadErrorMessage,
} from '../center/notification-text';
import {
  getUnreadSnapshot,
  setUnreadCount,
  subscribeUnread,
} from '../unread/unread-store';

// Trang Trung tâm thông báo, MỘT thành phần cho mọi vai trò (notification F2; PLAN 5.10; use case 2.4.59 b1 đến b4, A1).
// - Bộ lọc và trang ở URL (`?loc=`, `?trang=`); KHÔNG giữ thông báo ở kho trình duyệt (WTB-17).
// - Số chưa đọc luôn là số của MÁY CHỦ (kho chung của F1, cập nhật từ `soChuaDoc` trả về), không đếm danh sách đang hiện (WTB-17).
// - Mở một thông báo chưa đọc ⇒ `POST read` ĐÚNG một lần: gọi trong trình xử lý sự kiện (không trong effect, nên `StrictMode` không gọi hai lần) và chặn theo id (bấm đúp).
// - Panel chi tiết dùng chính dòng của danh sách (đã có đủ nội dung), không gọi `GET /notifications/:id`.
// - Bố cục theo Figma 412:2, 413:2 (chỉnh 01/12/2026): khung giữa rộng tối đa 960 px; một thẻ trắng chứa thanh tab gạch chân có số đếm, cột danh sách
//   360 px và panel chi tiết. Số ở tab chỉ lấy từ MÁY CHỦ: "Chưa đọc" = số chưa đọc; "Tất cả" = `total` của lần tải bộ lọc Tất cả (hay Đã đọc + chưa đọc);
//   "Đã đọc" = Tất cả − chưa đọc. Chưa từng tải Tất cả/Đã đọc (vào thẳng ?loc=chua-doc) thì hai tab đó không hiện số.

const WIDE_QUERY = '(min-width: 1024px)';

function parseFilter(value: string | null): ReadFilter {
  return READ_FILTERS.find((filter) => filter === value) ?? 'tat-ca';
}

function parsePage(value: string | null): number {
  return value !== null && /^[1-9][0-9]{0,5}$/.test(value) ? Number(value) : 1;
}

export function NotificationCenterPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const { search } = useLocation();
  const filter = parseFilter(params.get('loc'));
  const page = parsePage(params.get('trang'));
  const wide = useMediaQuery(WIDE_QUERY);
  const store = useSyncExternalStore(subscribeUnread, getUnreadSnapshot);

  // Số chưa đọc TĂNG (thăm dò của F1) khi đang ở trang 1 ⇒ tải lại để thông báo mới hiện ngay (WTB-03). Ở trang khác thì không kéo người dùng đi
  const reloadKey = page === 1 ? store.increases : -1;
  const { state, retry } = useRemote(
    async (signal) => ({
      data: await getNotifications({ page, filter }, signal),
      // Mốc "bây giờ" cho thời gian tương đối, lấy cùng lúc với dữ liệu
      now: Date.now(),
    }),
    [page, filter, reloadKey],
  );
  const data = state.status === 'ready' ? state.data.data : null;
  const now = state.status === 'ready' ? state.data.now : 0;
  // Tổng số thông báo (mọi trạng thái) theo lần tải gần nhất của bộ lọc Tất cả hay Đã đọc; dùng cho số ở tab. Cập nhật NGAY khi vẽ lúc có dữ liệu mới
  // (nếp "lưu giá trị từ lần vẽ trước" của React), không qua effect
  const [allTotal, setAllTotal] = useState<number | null>(null);
  const [countedData, setCountedData] = useState<typeof data>(null);
  if (data !== countedData) {
    setCountedData(data);
    if (data && filter === 'tat-ca') setAllTotal(data.total);
    else if (data && filter === 'da-doc')
      setAllTotal(data.total + data.soChuaDoc);
  }

  // Bộ lọc và trang này đã từng hiện dữ liệu chưa. Tải lại (có tin mới, sau "Đánh dấu đã đọc") mà hỏng thì người dùng vừa thấy danh sách: giữ hộp nhỏ,
  // không thay cả thẻ bằng màn lỗi lớn. Đổi bộ lọc hay trang thì tính lại từ đầu
  const viewKey = `${filter}|${page}`;
  const [shownKey, setShownKey] = useState<string | null>(null);
  const nextShownKey = data || shownKey === viewKey ? viewKey : null;
  if (nextShownKey !== shownKey) setShownKey(nextShownKey);
  const broken =
    state.status === 'error' &&
    shownKey !== viewKey &&
    isSystemFailure(state.error)
      ? state
      : null;

  // Đồng bộ chuông với số của máy chủ trả kèm danh sách
  useEffect(() => {
    if (data) setUnreadCount(data.soChuaDoc);
  }, [data]);

  const [selected, setSelected] = useState<NotificationItem | null>(null);
  const [readIds, setReadIds] = useState<ReadonlySet<string>>(new Set());
  const [markFailedId, setMarkFailedId] = useState<string | null>(null);
  const sentIds = useRef(new Set<string>());
  const [markAll, setMarkAll] = useState<'idle' | 'pending' | 'failed'>('idle');
  const markAllPending = useRef(false);

  const rowRefs = useRef(new Map<string, HTMLButtonElement>());
  const focusRowId = useRef<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const isRead = (item: NotificationItem) => item.daDoc || readIds.has(item.id);
  const unread = store.unread ?? data?.soChuaDoc ?? null;
  const detailAsScreen = !wide && selected !== null;

  const open = (item: NotificationItem) => {
    setSelected(item);
    setMarkFailedId(null);
    if (isRead(item) || sentIds.current.has(item.id)) return;
    sentIds.current.add(item.id);
    markNotificationRead(item.id).then(
      (result) => {
        setReadIds((prev) => new Set(prev).add(item.id));
        setUnreadCount(result.soChuaDoc);
      },
      () => {
        // Thất bại: vẫn xem được, nhắc nhỏ; mở lại thì thử lần nữa (WTB-08)
        sentIds.current.delete(item.id);
        setMarkFailedId(item.id);
      },
    );
  };

  const close = () => {
    focusRowId.current = selected?.id ?? null;
    setSelected(null);
  };

  const runMarkAll = async () => {
    if (markAllPending.current) return;
    markAllPending.current = true;
    setMarkAll('pending');
    try {
      const result = await markAllNotificationsRead();
      setUnreadCount(result.soChuaDoc);
      setMarkAll('idle');
      retry();
    } catch {
      setMarkAll('failed');
    } finally {
      markAllPending.current = false;
    }
  };

  const goTo = (next: { filter?: ReadFilter; page?: number }) => {
    const nextFilter = next.filter ?? filter;
    const nextPage = next.page ?? 1;
    const query = new URLSearchParams();
    if (nextFilter !== 'tat-ca') query.set('loc', nextFilter);
    if (nextPage > 1) query.set('trang', String(nextPage));
    setParams(query);
  };

  // Màn hẹp: mở chi tiết ⇒ tiêu điểm vào tiêu đề; Esc đóng (WTB-13)
  useEffect(() => {
    if (!detailAsScreen) return;
    headingRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        focusRowId.current = selected?.id ?? null;
        setSelected(null);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [detailAsScreen, selected?.id]);

  // Đóng chi tiết ⇒ tiêu điểm về hàng vừa mở (WTB-13)
  useEffect(() => {
    const id = focusRowId.current;
    if (id === null || detailAsScreen) return;
    const row = rowRefs.current.get(id);
    if (row) {
      row.focus();
      focusRowId.current = null;
    }
  });

  if (!user) return null;

  const detail = selected && (
    <NotificationDetail
      item={{ ...selected, daDoc: isRead(selected) }}
      vaiTro={user.vaiTro}
      linkPath={notificationLinkPath(
        selected.lienKet,
        user.vaiTro,
        selected.loai,
      )}
      // Chi tiết lịch hẹn "Quay lại" về đây, giữ `?loc=&trang=` (góp ý của Trung, 18/12/2026 cho Bệnh nhân; góp ý khảo sát 18/12/2026 mở ra cả Bác sĩ, Lễ tân, Quản trị viên: trang chi tiết của mỗi vai trò tự
      // tra bảng trắng của mình). Chỉ gắn cho đúng liên kết kiểu `LichHen`: các liên kết khác (yêu cầu đổi lịch, ví, hội thoại…) không có nơi nhận state
      linkState={
        selected.lienKet?.kieu === 'LichHen'
          ? appointmentBackState('ThongBao', search)
          : undefined
      }
      markFailed={markFailedId === selected.id}
      onBack={wide ? undefined : close}
      headingRef={headingRef}
    />
  );

  const counts: Record<ReadFilter, number | null> = {
    'tat-ca': allTotal,
    'chua-doc': unread,
    'da-doc':
      allTotal !== null && unread !== null
        ? Math.max(allTotal - unread, 0)
        : null,
  };

  const listColumn = (
    <div className="flex min-w-0 flex-col">
      {state.status === 'loading' && (
        // Khung giữ chỗ khi tải (WTB-10)
        <div
          role="status"
          aria-label={CENTER_TEXT.loading}
          className="flex flex-col gap-2 p-[15px]"
        >
          {[0, 1, 2].map((key) => (
            <div
              key={key}
              aria-hidden="true"
              className="h-20 animate-pulse rounded-xl bg-gray-100"
            />
          ))}
        </div>
      )}

      {state.status === 'error' && (
        <div className="p-[15px]">
          <div
            role="alert"
            className="rounded-xl border border-danger-line bg-danger-soft px-3 py-2 text-sm text-danger-strong"
          >
            <p>{loadErrorMessage(state.error)}</p>
            <button
              type="button"
              onClick={retry}
              className="mt-1 font-medium underline"
            >
              {CENTER_TEXT.retry}
            </button>
          </div>
        </div>
      )}

      {data && data.items.length === 0 && (
        // Trạng thái rỗng không đóng khung: chỉ là dòng chữ nhạt căn giữa
        <div className="px-[15px] py-10 text-center text-sm text-gray-500">
          {data.total > 0 && page > 1 ? (
            // Trang vượt cuối (URL gõ tay hay danh sách vừa ngắn lại): rỗng có lối quay lại (WTB-07)
            <>
              <p>{CENTER_TEXT.pastEnd}</p>
              <button
                type="button"
                onClick={() =>
                  goTo({
                    page: Math.ceil(data.total / data.pageSize),
                  })
                }
                className="mt-1 font-medium text-brand-strong underline"
              >
                {CENTER_TEXT.toLastPage}
              </button>
            </>
          ) : (
            <p>{EMPTY_TEXT[filter]}</p>
          )}
        </div>
      )}

      {data && data.items.length > 0 && (
        <ul aria-label={CENTER_TEXT.listLabel} className="flex flex-col">
          {data.items.map((item) => (
            <li key={item.id} className="border-b border-gray-100">
              <NotificationRow
                item={item}
                read={isRead(item)}
                selected={selected?.id === item.id}
                now={now}
                onSelect={() => open(item)}
                buttonRef={(element) => {
                  if (element) rowRefs.current.set(item.id, element);
                  else rowRefs.current.delete(item.id);
                }}
              />
            </li>
          ))}
        </ul>
      )}

      {data && Math.ceil(data.total / data.pageSize) > 1 && (
        <div className="p-[15px]">
          <NotificationPagination
            page={page}
            pageCount={Math.ceil(data.total / data.pageSize)}
            onPageChange={(next) => goTo({ page: next })}
          />
        </div>
      )}
    </div>
  );

  return (
    <section className="mx-auto flex w-full max-w-[960px] min-w-0 flex-col gap-[15px]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-[11.25px]">
          <span
            aria-hidden="true"
            className="flex size-[33.75px] shrink-0 items-center justify-center rounded-[13.375px] bg-cyan-50 text-brand"
          >
            <Bell className="size-[18.75px]" />
          </span>
          <div className="min-w-0">
            <h1 className="text-[16.875px] leading-[26.25px] font-semibold text-gray-900">
              {CENTER_TEXT.title}
            </h1>
            {unread !== null && (
              <p className="text-[11.25px] leading-[15px] text-gray-500">
                {unread === 0
                  ? 'Không có thông báo chưa đọc'
                  : `${unread} thông báo chưa đọc`}
              </p>
            )}
          </div>
        </div>
        {!detailAsScreen && (
          <button
            type="button"
            onClick={() => void runMarkAll()}
            // Vô hiệu khi không còn chưa đọc (theo số của máy chủ) hay đang gửi (WTB-09)
            disabled={markAll === 'pending' || unread === null || unread === 0}
            className="inline-flex items-center gap-[5.625px] rounded-[13.375px] border border-cyan-200 bg-white px-[11.25px] py-[5.625px] text-[13.125px] leading-[18.75px] font-medium text-brand-strong hover:bg-cyan-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CheckCheck aria-hidden="true" className="size-[15px]" />
            {markAll === 'pending'
              ? CENTER_TEXT.markAllPending
              : CENTER_TEXT.markAll}
          </button>
        )}
      </div>
      {markAll === 'failed' && (
        <p role="alert" className="text-sm text-danger">
          {CENTER_TEXT.markAllFailed}
        </p>
      )}

      {/* `overflow-clip` (không phải `hidden`): vẫn cắt theo góc bo nhưng không thành vùng cuộn, để panel chi tiết bám được theo cửa sổ */}
      <div className="min-w-0 overflow-clip rounded-[15px] border border-gray-100 bg-white shadow-sm">
        {detailAsScreen ? (
          detail
        ) : (
          <>
            {/* Thanh tab gạch chân (Figma 412:171); nút `aria-pressed` như trước */}
            <div
              role="group"
              aria-label={CENTER_TEXT.tabsLabel}
              // Không dùng `-mb-px` ở nút: gạch chân tràn 1 px làm thanh có thanh cuộn dọc (Trung báo 01/12/2026); `overflow-y-hidden` chặn hẳn
              className="flex overflow-x-auto overflow-y-hidden border-b border-gray-100 px-[15px]"
            >
              {READ_FILTERS.map((value) => {
                const active = filter === value;
                const count = counts[value];
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => goTo({ filter: value })}
                    className={`flex shrink-0 items-center gap-[5.625px] border-b-2 p-[11.25px] text-[13.125px] leading-[18.75px] font-medium ${
                      active
                        ? 'border-brand text-brand-strong'
                        : 'border-transparent text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    {FILTER_LABELS[value]}
                    {count !== null && (
                      <span
                        className={`rounded-full px-[5.625px] py-[1.875px] text-[11px] leading-[11px] font-semibold ${
                          value === 'chua-doc'
                            ? 'bg-red-100 text-red-600'
                            : active
                              ? 'bg-cyan-100 text-brand-strong'
                              : 'bg-gray-100 text-gray-500'
                        }`}
                      >
                        {count > 99 ? '99+' : count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {broken !== null ? (
              <div className="px-[15px]">
                <PageLoadError error={broken.error} onRetry={retry} />
              </div>
            ) : wide ? (
              <div className="grid min-h-[420px] grid-cols-[360px_minmax(0,1fr)]">
                <div className="min-w-0 border-r border-gray-100">
                  {listColumn}
                </div>
                {selected ? (
                  // Bám theo khi cuộn danh sách (17/12/2026). `self-start`: ô lưới không bị kéo cao bằng hàng thì mới dính được. Panel cao hơn màn hình thì tự cuộn
                  // để vẫn đọc hết; `key`: chọn thông báo khác là về đầu panel.
                  <div
                    key={selected.id}
                    className="sticky top-4 max-h-[calc(100vh-2rem)] min-w-0 self-start overflow-y-auto"
                  >
                    {detail}
                  </div>
                ) : (
                  // Chưa chọn (Figma 412:261): biểu tượng chuông và câu gợi ý ở giữa
                  <div className="flex flex-col items-center justify-center gap-[15px] p-[30px] text-center">
                    <span
                      aria-hidden="true"
                      className="flex size-[52.5px] items-center justify-center rounded-[15px] border border-gray-100 bg-gray-50 text-gray-300"
                    >
                      <Bell className="size-[22.5px]" />
                    </span>
                    <p className="text-[13.125px] leading-[18.75px] text-gray-400">
                      {CENTER_TEXT.chooseHint}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              listColumn
            )}
          </>
        )}
      </div>
    </section>
  );
}

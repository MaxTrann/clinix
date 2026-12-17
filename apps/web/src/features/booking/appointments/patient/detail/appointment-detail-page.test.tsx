import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { Link } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  bookingPaymentPath,
  patientAppointmentDetailPath,
} from '../../../../../shared/routes/booking-paths';
import {
  DETAIL_API_PATH,
  DETAIL_CODE,
  LIST_MARK,
  cancelBox,
  cancelButton,
  cleanUpDetailPage,
  costRows,
  currentUrl,
  detailLoaded,
  renderDetailPage,
} from '../../../testing/appointment-detail-harness';
import { makeDetail } from '../../../testing/fake-appointment-detail-api';
import { APPOINTMENT_STATES } from '../../common/appointment-status';
import { DETAIL_TEXT } from './detail-messages';

// booking F2: trang chi tiết lịch hẹn của Bệnh nhân với API giả (không gọi backend thật). Mã LCT là [đề xuất] (PLAN booking mục 7.33 sau khi duyệt); LH-02, LH-04
// là tổng của các mã này. Dữ liệu giả. Hộp huỷ ở `cancel-box.test.tsx`, lỗi ở `appointment-detail-errors.test.tsx`, router ở `appointment-detail-routing.test.tsx`.
afterEach(cleanUpDetailPage);

const LABELS: Record<string, string> = {
  ChoThanhToan: 'Chờ thanh toán',
  DaXacNhan: 'Đã xác nhận',
  DaTiepDon: 'Đã tiếp đón',
  HoanThanh: 'Hoàn thành',
  DaHuy: 'Đã hủy',
  VangMat: 'Vắng mặt',
};
// Ma trận của backend: Bệnh nhân chỉ huỷ được hai trạng thái này (`choPhepHuy` do máy chủ trả; fake đặt đúng như vậy)
const CANCELLABLE = new Set(['ChoThanhToan', 'DaXacNhan']);

const summary = () => screen.getByRole('region', { name: DETAIL_TEXT.summary });
const timeline = () =>
  screen.getByRole('list', { name: DETAIL_TEXT.timelineTitle });

describe('trang chi tiết theo trạng thái', () => {
  it.each(APPOINTMENT_STATES)(
    'LCT-01 trạng thái %s ⇒ chip đúng chữ, thẻ đầu, thông tin, chi phí, mốc trạng thái; chỉ ChoThanhToan và DaXacNhan có nút huỷ (LH-02)',
    async (status) => {
      renderDetailPage({
        before: (api) => {
          api.detail = makeDetail({
            trangThai: status,
            choPhepHuy: CANCELLABLE.has(status),
            hanThanhToan:
              status === 'ChoThanhToan' ? '2026-10-20T01:15:00.000Z' : null,
          });
        },
      });
      await detailLoaded();

      expect(
        screen.getByRole('heading', { level: 1, name: 'Chi tiết lịch hẹn' }),
      ).toBeInTheDocument();
      // Thẻ đầu: mã, chip, chuyên khoa, bốn ô (giờ theo giờ Việt Nam)
      const head = within(summary());
      expect(head.getByText(DETAIL_CODE)).toBeInTheDocument();
      expect(head.getByText(LABELS[status])).toBeInTheDocument();
      expect(
        head.getByRole('heading', { level: 2, name: 'Tim mạch' }),
      ).toBeInTheDocument();
      expect(head.getByText('Nguyễn Minh Anh')).toBeInTheDocument();
      expect(head.getByText('Thứ 3, 20/10/2026')).toBeInTheDocument();
      expect(head.getByText('08:00')).toBeInTheDocument();
      expect(head.getByText('CLINIX Quận 1')).toBeInTheDocument();
      expect(head.getByText('Nguyễn Văn A')).toBeInTheDocument();
      expect(head.getByText('Bản thân')).toBeInTheDocument();

      // Thông tin lịch hẹn: có hàng Dịch vụ (thêm), không có Kênh đặt
      expect(
        screen.getByRole('heading', { level: 2, name: 'Thông tin lịch hẹn' }),
      ).toBeInTheDocument();
      expect(screen.getByText('Khám tim mạch')).toBeInTheDocument();
      expect(
        screen.getByText('Đau ngực nhẹ, theo dõi huyết áp'),
      ).toBeInTheDocument();
      expect(screen.queryByText('Kênh đặt')).toBeNull();
      expect(screen.queryByText('Đặt trực tuyến')).toBeNull();
      // doctor-exam F6: `HoanThanh` có thẻ "Đánh giá bác sĩ" và thẻ hồ sơ THẬT thay câu tĩnh (ở đây `exam-records` trả 404 của API giả nên hai thẻ ở trạng thái lỗi; nội dung ở `appointment-detail-exam.test.tsx`);
      // trạng thái khác giữ câu cũ và không có thẻ đánh giá
      if (status === 'HoanThanh') {
        expect(
          screen.getByRole('heading', { level: 2, name: 'Đánh giá bác sĩ' }),
        ).toBeInTheDocument();
        expect(screen.queryByText(DETAIL_TEXT.recordNote)).toBeNull();
      } else {
        expect(screen.queryByText(/Đánh giá bác sĩ/)).toBeNull();
        expect(screen.getByText(DETAIL_TEXT.recordNote)).toBeInTheDocument();
      }

      // Chi phí
      expect(
        screen.getByRole('heading', { level: 2, name: 'Chi phí & Thanh toán' }),
      ).toBeInTheDocument();
      expect(screen.getByText('300.000đ')).toBeInTheDocument();
      expect(screen.getByText('100.000đ')).toBeInTheDocument();

      // Mốc trạng thái: đúng một bước hiện tại với ba trạng thái trong luồng; không có chữ "Chưa ghi nhận"
      const steps = within(timeline()).getAllByRole('listitem');
      const current = steps.filter(
        (step) => step.getAttribute('aria-current') === 'step',
      );
      expect(current).toHaveLength(
        ['DaXacNhan', 'DaTiepDon', 'HoanThanh'].includes(status) ? 1 : 0,
      );
      expect(steps).toHaveLength(
        status === 'DaHuy' || status === 'VangMat' ? 4 : 3,
      );
      expect(screen.queryByText('Chưa ghi nhận')).toBeNull();

      // Nút huỷ chỉ khi `choPhepHuy` (Q45: có cả ở ChoThanhToan)
      if (CANCELLABLE.has(status)) expect(cancelButton()).toBeInTheDocument();
      else expect(cancelButton()).toBeNull();
      expect(cancelBox()).toBeNull();
    },
  );

  // booking F12 (UI-05, UI-07; Đại 14/11/2026). Mã UIF là [đề xuất] (PLAN booking mục 7.48). jsdom không đo khoảng cách nên đây là bằng chứng CẤU TRÚC (mọi hàng cùng dạng ⇒ đoạn nối đều);
  // số đo thật của đoạn nối (đo bằng trình duyệt) ở TRACKING 3.42.
  it.each(APPOINTMENT_STATES)(
    'UIF-05 trạng thái %s ⇒ MỌI hàng của mốc có dòng phụ (chữ "Chưa đến" hay chỗ chừa trống) và đúng (số bước − 1) đoạn nối nên các đoạn nối đều nhau; không chữ "Chưa ghi nhận" (F2 đã bỏ)',
    async (status) => {
      renderDetailPage({
        before: (api) => {
          api.detail = makeDetail({ trangThai: status, choPhepHuy: false });
        },
      });
      await detailLoaded();
      const steps = within(timeline()).getAllByRole('listitem');
      for (const step of steps) {
        const reserved = step.querySelectorAll(
          '[data-testid="timeline-reserved-line"]',
        );
        const hasUpcoming = within(step).queryByText('Chưa đến') !== null;
        // Đúng MỘT trong ba: chỗ chừa trống, dòng giờ của bước (booking B19: lịch cũ hiện "—") hoặc chữ "Chưa đến"
        const notes = step.querySelectorAll('[data-testid="timeline-note"]');
        expect(reserved.length + notes.length + (hasUpcoming ? 1 : 0)).toBe(1);
      }
      expect(
        within(timeline()).getAllByTestId('timeline-connector'),
      ).toHaveLength(steps.length - 1);
      expect(screen.queryByText('Chưa ghi nhận')).toBeNull();
    },
  );

  it('UIF-07 tiêu đề khối "Trạng thái lịch hẹn" cùng kiểu ba khối còn lại: cùng một lớp CSS của `DetailCard` (đường kẻ dưới, `px-5 py-3.5`, chữ thường đậm), không CHỮ HOA, có biểu tượng', async () => {
    renderDetailPage();
    await detailLoaded();
    const heads = [
      'Thông tin lịch hẹn',
      'Chi phí & Thanh toán',
      'Hồ sơ khám bệnh',
      'Trạng thái lịch hẹn',
    ].map((name) => screen.getByRole('heading', { level: 2, name }));
    for (const head of heads) {
      expect(head.className).toBe(heads[0].className);
      expect(head.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
      expect(head).not.toHaveClass('uppercase');
    }
    expect(heads[3]).toHaveClass('border-b', 'px-5', 'py-3.5', 'font-semibold');
  });

  it('LCT-01 mã trạng thái lạ và DaDoiLich ⇒ chip "Chưa xác định", trang không vỡ, không lộ mã thô', async () => {
    renderDetailPage({
      before: (api) => {
        api.detail = makeDetail({ trangThai: 'DaDoiLich', choPhepHuy: false });
      },
    });
    await detailLoaded();

    expect(within(summary()).getByText('Chưa xác định')).toBeInTheDocument();
    expect(document.body.textContent).not.toContain('DaDoiLich');
    expect(cancelButton()).toBeNull();
  });

  it('LCT-01 người thân ⇒ "Người thân"; lyDoKham null hay rỗng ⇒ "Không ghi lý do"; lý do chứa thẻ HTML chỉ hiện dạng chữ', async () => {
    renderDetailPage({
      before: (api) => {
        api.detail = makeDetail({
          nguoiKham: {
            hoTen: 'Bùi Minh Khoa',
            laBanThan: false,
            moiQuanHe: 'Con',
          },
          lyDoKham: null,
        });
      },
    });
    await detailLoaded();
    expect(within(summary()).getByText('Người thân')).toBeInTheDocument();
    expect(screen.getByText(DETAIL_TEXT.noReason)).toBeInTheDocument();
  });

  it('LCT-01 lyDoKham rỗng hay toàn khoảng trắng ⇒ "Không ghi lý do"; chứa mã HTML ⇒ hiện nguyên chữ, không dựng phần tử', async () => {
    renderDetailPage({
      before: (api) => {
        api.detail = makeDetail({ lyDoKham: '   ' });
      },
    });
    await detailLoaded();
    expect(screen.getByText(DETAIL_TEXT.noReason)).toBeInTheDocument();
  });

  it('LCT-01 lý do khám chứa thẻ HTML ⇒ hiện nguyên chữ (React thoát ký tự), không chèn phần tử', async () => {
    renderDetailPage({
      before: (api) => {
        api.detail = makeDetail({ lyDoKham: '<img src=x onerror=alert(1)>' });
      },
    });
    await detailLoaded();
    expect(
      screen.getByText('<img src=x onerror=alert(1)>'),
    ).toBeInTheDocument();
    expect(document.querySelector('img')).toBeNull();
  });

  it('LCT-01 trong lúc tải ⇒ tiêu đề và liên kết quay lại vẫn hiện cùng "Đang tải"', async () => {
    renderDetailPage({
      before: (api) =>
        api.failNext('detail', () => new Promise<Response>(() => {})),
    });

    expect(
      screen.getByRole('heading', { level: 1, name: 'Chi tiết lịch hẹn' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Lịch hẹn của tôi' }),
    ).toBeInTheDocument();
    expect(screen.getByText(DETAIL_TEXT.loading)).toBeInTheDocument();
    expect(summaryOrNull()).toBeNull();
  });

  it('LCT-07 liên kết "Lịch hẹn của tôi" đưa về danh sách', async () => {
    renderDetailPage();
    await detailLoaded();

    fireEvent.click(screen.getByRole('link', { name: 'Lịch hẹn của tôi' }));
    expect(await screen.findByText(LIST_MARK)).toBeInTheDocument();
    expect(currentUrl()).toBe('/benh-nhan/lich-hen-cua-toi');
  });
});

const summaryOrNull = () =>
  screen.queryByRole('region', { name: DETAIL_TEXT.summary });

describe('thanh toán, hoàn tiền: không bịa số', () => {
  it('LCT-03 thanhToan và hoanTien là null ⇒ "Chưa ghi nhận thanh toán", KHÔNG có "Còn phải thu", "Đã thu", "Hoàn tiền", "Đã hoàn vào ví", "Còn thu"', async () => {
    renderDetailPage();
    await detailLoaded();

    expect(screen.getByText(DETAIL_TEXT.noPayment)).toBeInTheDocument();
    for (const label of [
      'Đã thu',
      'Còn phải thu',
      'Hoàn tiền',
      'Đã hoàn vào ví',
      'Thu tại quầy',
    ]) {
      expect(screen.queryByText(label)).toBeNull();
    }
    expect(screen.queryByText(/Còn thu/)).toBeNull();
    // Giá khám 300.000đ, cọc 100.000đ: client không tự trừ ra 200.000đ
    expect(screen.queryByText('200.000đ')).toBeNull();
  });

  it('LCT-03 thanhToan khác null ⇒ Đã thu, Còn phải thu theo cổng, bỏ dòng "Chưa ghi nhận thanh toán"; hoanTien thành công ⇒ "Đã hoàn vào ví"', async () => {
    renderDetailPage({
      before: (api) => {
        api.detail = makeDetail({
          thanhToan: { daThu: '100000.00', conPhaiThu: '200000.00' },
          hoanTien: { soTien: '50000.00', trangThai: 'ThanhCong' },
        });
      },
    });
    await detailLoaded();

    expect(screen.queryByText(DETAIL_TEXT.noPayment)).toBeNull();
    const dataRow = (label: string) =>
      screen.getByText(label, { selector: 'dt' }).parentElement as HTMLElement;
    expect(within(dataRow('Đã thu')).getByText('100.000đ')).toBeInTheDocument();
    expect(
      within(dataRow('Còn phải thu')).getByText('200.000đ'),
    ).toBeInTheDocument();
    expect(
      within(dataRow('Đã hoàn vào ví')).getByText('50.000đ'),
    ).toBeInTheDocument();
    // HH-02 (Đại chốt 02/12/2026): nhãn đã nói "đã hoàn" nên không còn dòng phụ, không còn nhãn cũ
    expect(screen.queryByText('Đã hoàn')).toBeNull();
    expect(screen.queryByText('Hoàn tiền')).toBeNull();
  });

  it('LCT-03 hoanTien ThatBai ⇒ "Hoàn tiền chưa thành công"', async () => {
    renderDetailPage({
      before: (api) => {
        api.detail = makeDetail({
          trangThai: 'DaHuy',
          choPhepHuy: false,
          hoanTien: { soTien: '50000.00', trangThai: 'ThatBai' },
        });
      },
    });
    await detailLoaded();
    expect(screen.getByText('Hoàn tiền chưa thành công')).toBeInTheDocument();
  });

  it('LCT-03 DaHuy ⇒ "Thu tại quầy: Không thu" theo trạng thái (Vắng mặt và các trạng thái khác: UILH-01, UILH-02)', async () => {
    renderDetailPage({
      before: (api) => {
        api.detail = makeDetail({ trangThai: 'DaHuy', choPhepHuy: false });
      },
    });
    await detailLoaded();
    const row = screen.getByText('Thu tại quầy', { selector: 'dt' })
      .parentElement as HTMLElement;
    expect(within(row).getByText('Không thu')).toBeInTheDocument();
  });

  it('LCT-03 tiền lớn hơn 2^53 giữ đủ chữ số (không qua số thực)', async () => {
    renderDetailPage({
      before: (api) => {
        api.detail = makeDetail({
          giaSnapshot: '9007199254740993.00',
          tienCoc: '0.00',
        });
      },
    });
    await detailLoaded();
    expect(screen.getByText('9.007.199.254.740.993đ')).toBeInTheDocument();
    expect(screen.getByText('0đ')).toBeInTheDocument();
  });
});

// Sửa giao diện 02/12/2026 (HT-01, lỗi L-03; nhãn của HH-02). Mã UILH là [đề xuất]. Máy chủ trả `conPhaiThu` cho MỌI trạng thái (chưa thu gì thì bằng giá khám),
// nên web phải ẩn theo trạng thái. Mọi số ở đây là số "máy chủ" trả, web không cộng trừ.
describe('thẻ chi phí theo trạng thái và nhãn tiền hoàn', () => {
  const open = async (over: Parameters<typeof makeDetail>[0]) => {
    renderDetailPage({
      before: (api) => {
        api.detail = makeDetail({ choPhepHuy: false, ...over });
      },
    });
    await detailLoaded();
  };
  const PRICE = ['Giá khám', '300.000đ'];
  const DEPOSIT = ['Cọc yêu cầu', '100.000đ'];
  const NO_COUNTER = ['Thu tại quầy', 'Không thu'];
  const UNPAID = { daThu: '0.00', conPhaiThu: '300000.00' };
  const DEPOSITED = { daThu: '100000.00', conPhaiThu: '200000.00' };

  it.each([
    ['DaHuy', 'chưa thu đồng nào', UNPAID, '0đ'],
    ['DaHuy', 'đã thu cọc', DEPOSITED, '100.000đ'],
    ['VangMat', 'chưa thu đồng nào', UNPAID, '0đ'],
    ['VangMat', 'đã thu cọc', DEPOSITED, '100.000đ'],
  ])(
    'UILH-01 %s, %s: ẩn "Còn phải thu", giữ "Đã thu", đúng MỘT dòng "Thu tại quầy: Không thu"',
    async (trangThai, _name, thanhToan, paid) => {
      await open({ trangThai, thanhToan });
      expect(costRows()).toEqual([
        PRICE,
        DEPOSIT,
        ['Đã thu', paid],
        NO_COUNTER,
      ]);
    },
  );

  it.each([
    'ChoThanhToan',
    'DaXacNhan',
    'DaTiepDon',
    'HoanThanh',
    'LA_LA',
  ] as const)(
    'UILH-02 %s không đổi: "Còn phải thu" đúng số máy chủ, không có "Thu tại quầy"',
    async (trangThai) => {
      // Số cố ý KHÁC giá trừ đã thu: web mà tự tính thì ca này đỏ
      await open({
        trangThai,
        thanhToan: { daThu: '100000.00', conPhaiThu: '123456.00' },
      });
      expect(costRows()).toEqual([
        PRICE,
        DEPOSIT,
        ['Đã thu', '100.000đ'],
        ['Còn phải thu', '123.456đ'],
      ]);
    },
  );

  // Góp ý kiểm tay 17/12/2026: câu cũ "Thanh toán trực tiếp tại quầy." đứng dưới nút cọc dễ hiểu là trả cọc ở quầy. Chữ viết nguyên văn để đổi hằng là đỏ
  const COST_NOTE =
    'Giá khám chỉ mang tính tham khảo. Phần còn lại sau cọc thanh toán tại quầy.';
  const PRICE_NOTE = 'Giá khám chỉ mang tính tham khảo.';
  it.each([
    ['ChoThanhToan', COST_NOTE],
    ['DaXacNhan', COST_NOTE],
    ['DaTiepDon', COST_NOTE],
    ['HoanThanh', COST_NOTE],
    ['DaHuy', PRICE_NOTE],
    ['VangMat', PRICE_NOTE],
  ] as const)(
    'GY-04 %s: câu dưới thẻ chi phí nói đúng phần nào trả ở quầy',
    async (trangThai, note) => {
      await open({ trangThai, thanhToan: null });
      expect(
        screen.getByText(/^Giá khám chỉ mang tính tham khảo/).textContent,
      ).toBe(note);
    },
  );

  it.each(['DaHuy', 'VangMat'])(
    'UILH-03 %s với thanhToan = null: giữ "Chưa ghi nhận thanh toán", vẫn "Không thu", không bịa "Đã thu"',
    async (trangThai) => {
      await open({ trangThai, thanhToan: null });
      expect(costRows()).toEqual([
        PRICE,
        ['Cọc yêu cầu', `100.000đ${DETAIL_TEXT.noPayment}`],
        NO_COUNTER,
      ]);
    },
  );

  it.each([
    [
      'DaHuy',
      'ThanhCong',
      [['Đã hoàn vào ví', '50.000đ'], NO_COUNTER] as string[][],
    ],
    [
      'DaHuy',
      'ThatBai',
      [['Hoàn tiền', '50.000đHoàn tiền chưa thành công'], NO_COUNTER],
    ],
    // Hoàn đặc biệt trên lịch không huỷ: cùng một nhãn
    [
      'HoanThanh',
      'ThanhCong',
      [
        ['Còn phải thu', '200.000đ'],
        ['Đã hoàn vào ví', '50.000đ'],
      ],
    ],
  ] as const)(
    'UILH-09 %s, hoàn %s: nhãn "Đã hoàn vào ví" không dòng phụ chỉ khi hoàn thành công; hoàn lỗi giữ "Hoàn tiền"',
    async (trangThai, refundState, tail) => {
      await open({
        trangThai,
        thanhToan: DEPOSITED,
        hoanTien: { soTien: '50000.00', trangThai: refundState },
      });
      expect(costRows()).toEqual([
        PRICE,
        DEPOSIT,
        ['Đã thu', '100.000đ'],
        ...tail,
      ]);
    },
  );
});

describe('lịch chờ thanh toán', () => {
  it('LCT-04 WPF6-60 hạn thanh toán theo giờ Việt Nam (17:30 UTC là 00:30 ngày hôm sau), nút Thanh toán là LIÊN KẾT tới trang thanh toán của đúng mã, KHÔNG bộ hẹn giờ đếm ngược', async () => {
    const setIntervalSpy = vi.spyOn(globalThis, 'setInterval');
    renderDetailPage({
      before: (api) => {
        api.detail = makeDetail({
          trangThai: 'ChoThanhToan',
          choPhepHuy: true,
          hanThanhToan: '2026-10-19T17:30:00.000Z',
        });
      },
    });
    await detailLoaded();

    expect(screen.getByText(DETAIL_TEXT.payBefore)).toBeInTheDocument();
    const deadline = screen.getByText('00:30, Thứ 3, 20/10/2026');
    expect(deadline.tagName).toBe('TIME');
    expect(deadline).toHaveAttribute('datetime', '2026-10-19T17:30:00.000Z');

    // Đổi ở booking F6 (Đại duyệt 23/11/2026, WPF6-60): trước đó là nút vô hiệu kèm "Chưa được triển khai" (nếp LTN-05)
    const pay = screen.getByRole('link', { name: DETAIL_TEXT.payButton });
    expect(pay).toHaveAttribute('href', bookingPaymentPath(DETAIL_CODE));
    expect(
      screen.queryByRole('button', { name: DETAIL_TEXT.payButton }),
    ).toBeNull();
    expect(screen.queryByText('Chưa được triển khai')).toBeNull();
    expect(screen.getByText(DETAIL_TEXT.waitingDeposit)).toBeInTheDocument();
    // Có nút huỷ (Q45) và không có đếm ngược
    expect(cancelButton()).toBeInTheDocument();
    // `findBy` của Testing Library tự đặt một `setInterval` 50 ms (`checkRealTimersCallback`): bỏ nó ra, trang không được đặt bộ hẹn giờ lặp nào (đếm ngược là của F6)
    const pageIntervals = setIntervalSpy.mock.calls.filter(
      ([callback]) =>
        (callback as { name?: string }).name !== 'checkRealTimersCallback',
    );
    expect(pageIntervals).toEqual([]);
    setIntervalSpy.mockRestore();
  });

  it('LCT-04 WPF6-60 hanThanhToan null ⇒ không có khối hạn, liên kết Thanh toán vẫn có (trang thanh toán tự xử lý); trạng thái khác ChoThanhToan ⇒ không có Thanh toán', async () => {
    renderDetailPage({
      before: (api) => {
        api.detail = makeDetail({
          trangThai: 'ChoThanhToan',
          hanThanhToan: null,
        });
      },
    });
    await detailLoaded();
    expect(screen.queryByText(DETAIL_TEXT.payBefore)).toBeNull();
    expect(
      screen.getByRole('link', { name: DETAIL_TEXT.payButton }),
    ).toHaveAttribute('href', bookingPaymentPath(DETAIL_CODE));
  });

  it('LCT-04 lịch DaXacNhan ⇒ không có khối hạn thanh toán, không có nút Thanh toán', async () => {
    renderDetailPage();
    await detailLoaded();
    expect(screen.queryByText(DETAIL_TEXT.payBefore)).toBeNull();
    expect(
      screen.queryByRole('link', { name: DETAIL_TEXT.payButton }),
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: DETAIL_TEXT.payButton }),
    ).toBeNull();
  });
});

describe('nút huỷ theo choPhepHuy của máy chủ, không theo trạng thái', () => {
  it.each([
    ['ChoThanhToan', true, true],
    ['DaXacNhan', true, true],
    ['DaXacNhan', false, false],
    ['ChoThanhToan', false, false],
    ['DaTiepDon', false, false],
    ['HoanThanh', false, false],
    ['DaHuy', false, false],
    ['VangMat', false, false],
    // Web tin vào `choPhepHuy` của máy chủ (cùng ma trận backend), không viết ma trận thứ hai
    ['DaTiepDon', true, true],
  ] as const)(
    'LCT-02 trạng thái %s với choPhepHuy = %s ⇒ nút huỷ %s (Q45, LH-04)',
    async (status, allowed, shown) => {
      renderDetailPage({
        before: (api) => {
          api.detail = makeDetail({ trangThai: status, choPhepHuy: allowed });
        },
      });
      await detailLoaded();

      if (shown) expect(cancelButton()).toBeInTheDocument();
      else expect(cancelButton()).toBeNull();
    },
  );
});

describe('chỉ đọc, bộ nhớ, đổi mã', () => {
  it('LCT-10 xem chi tiết: đúng một GET tới đường dẫn của lịch, gắn token, 0 lời gọi ghi (không POST, PUT, DELETE)', async () => {
    const { api } = renderDetailPage();
    await detailLoaded();

    expect(api.requests).toHaveLength(1);
    expect(api.requests[0]).toMatchObject({
      method: 'GET',
      path: DETAIL_API_PATH,
      hasToken: true,
    });
    expect(api.writes()).toEqual([]);
  });

  it('LCT-09 không localStorage, sessionStorage, cookie, console; URL không đổi khi xem trang', async () => {
    const storageWrite = vi.spyOn(Storage.prototype, 'setItem');
    // Kiểm theo TRẠNG THÁI THẬT của kho, không chỉ theo `spy`: ở môi trường test này `vi.spyOn(Storage.prototype, 'setItem')` chỉ thấy lần gọi ĐẦU TIÊN
    // (sau `mockRestore()` một spy mới bị mù dù `localStorage.length` đã tăng; đo 12/11/2026 khi đột biến M10 sống sót), nên `length` mới là chốt chặn đáng tin.
    localStorage.clear();
    sessionStorage.clear();
    const consoleSpies = (
      ['log', 'info', 'warn', 'error', 'debug'] as const
    ).map((method) => vi.spyOn(console, method));
    const cookiesBefore = document.cookie;
    renderDetailPage();
    await detailLoaded();

    expect(storageWrite).not.toHaveBeenCalled();
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    expect(document.cookie).toBe(cookiesBefore);
    for (const spy of consoleSpies) expect(spy).not.toHaveBeenCalled();
    expect(currentUrl()).toBe(patientAppointmentDetailPath(DETAIL_CODE));
    // Dữ liệu cá nhân không nằm ở kho nào của trình duyệt
    expect(JSON.stringify({ ...localStorage })).not.toContain(DETAIL_CODE);
    expect(JSON.stringify({ ...sessionStorage })).not.toContain(DETAIL_CODE);
    storageWrite.mockRestore();
    for (const spy of consoleSpies) spy.mockRestore();
  });

  it('LCT-10 đổi mã lịch hẹn trên URL (cùng component) ⇒ hộp huỷ đóng, tải đúng chi tiết mới, không giữ state của lịch trước', async () => {
    const { api } = renderDetailPage({
      extra: (
        <Link to={patientAppointmentDetailPath('CP20261099999')}>
          sang lịch khác
        </Link>
      ),
    });
    await detailLoaded();
    fireEvent.click(cancelButton() as HTMLElement);
    expect(
      await screen.findByRole('region', { name: 'Xác nhận hủy lịch hẹn?' }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('link', { name: 'sang lịch khác' }));
    await waitFor(() =>
      expect(
        api.callsTo('GET', '/patient/appointments/CP20261099999'),
      ).toHaveLength(1),
    );
    await detailLoaded();

    expect(cancelBox()).toBeNull();
    expect(cancelButton()).toBeInTheDocument();
    expect(api.writes()).toEqual([]);
  });
});

describe('MOW-05 booking B19 — Bệnh nhân: giờ THẬT dưới từng bước của thanh "Trạng thái lịch hẹn"', () => {
  const MOC = {
    xacNhan: '2026-10-16T03:00:00.000Z',
    tiepDon: '2026-10-19T07:20:00.000Z',
    hoanThanh: '2026-10-19T08:05:00.000Z',
  };
  const open = async (over: Parameters<typeof makeDetail>[0]) => {
    renderDetailPage({
      before: (api) => {
        api.detail = makeDetail({ choPhepHuy: false, ...over });
      },
    });
    await detailLoaded();
  };
  const steps = () =>
    within(timeline())
      .getAllByRole('listitem')
      .map((step) => step.textContent);

  it('HoanThanh: ba giờ HH:mm dd/MM theo giờ Việt Nam dưới đúng ba bước', async () => {
    await open({ trangThai: 'HoanThanh', moc: MOC });
    expect(steps()).toEqual([
      'Đã xác nhận10:00 16/10Đã qua',
      'Đã tiếp đón14:20 19/10Đã qua',
      'Hoàn thành15:05 19/10Hiện tại',
    ]);
  });

  it('DaTiepDon: giờ ở bước đã qua và hiện tại, "Chưa đến" ở bước Hoàn thành', async () => {
    await open({ trangThai: 'DaTiepDon', moc: MOC });
    expect(steps()).toEqual([
      'Đã xác nhận10:00 16/10Đã qua',
      'Đã tiếp đón14:20 19/10Hiện tại',
      'Hoàn thànhChưa đến',
    ]);
  });

  it('lịch cũ (ba mốc null) ⇒ "—" ở bước đã qua và hiện tại; chỉ bước có mốc mới có giờ', async () => {
    await open({
      trangThai: 'HoanThanh',
      moc: {
        xacNhan: null,
        tiepDon: '2026-10-19T07:20:00.000Z',
        hoanThanh: null,
      },
    });
    expect(steps()).toEqual([
      'Đã xác nhận—Đã qua',
      'Đã tiếp đón14:20 19/10Đã qua',
      'Hoàn thành—Hiện tại',
    ]);
  });

  it.each(['ChoThanhToan', 'DaHuy', 'VangMat'] as const)(
    'MOW-08 trạng thái %s: KHÔNG hiện giờ nào dù API có mốc',
    async (trangThai) => {
      await open({ trangThai, moc: MOC });
      expect(screen.queryAllByTestId('timeline-note')).toHaveLength(0);
      expect(document.body.textContent).not.toMatch(
        /10:00 16\/10|14:20 19\/10|15:05 19\/10/,
      );
    },
  );
});

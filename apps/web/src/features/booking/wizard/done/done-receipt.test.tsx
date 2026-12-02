import { fireEvent, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  PATIENT_APPOINTMENTS_PATH,
  bookingDonePath,
} from '../../../../shared/routes/booking-paths';
import {
  DONE_CODE,
  HOME_MARK,
  LIST_MARK,
  cleanUpDonePage,
  renderDonePage,
} from '../../testing/done-step-harness';
import { makeDetail } from '../../testing/fake-appointment-detail-api';
import { HOME_PATH } from './done-actions';
import { DONE_TEXT } from './done-messages';

// booking F7: phiếu hẹn của Bước 6 (Figma `453:2`). WZ-11 của PLAN booking 7.18; HTR-01…HTR-08 là [đề xuất] (mục 7.42, TRACKING 3.36.3). Booking UI6 (B6-02, B6-03, B6-05): UI6-10…UI6-14 [đề xuất],
// chức danh bác sĩ, địa chỉ chi nhánh, quan hệ người khám, chi phí một hàng cọc. Dữ liệu giả; không gọi backend thật.
// Mọi số tiền là chuỗi của API (H4): không `Number`, không cộng trừ ở client.
afterEach(cleanUpDonePage);

const success = () =>
  screen.findByRole('heading', { level: 1, name: DONE_TEXT.successTitle });
const detailsCard = () =>
  screen.getByRole('region', { name: DONE_TEXT.detailsTitle });
const costCard = () =>
  screen.getByRole('region', { name: DONE_TEXT.costTitle });
// Hàng "nhãn, giá trị" của một thẻ: phần tử cha của `dt`
const row = (card: HTMLElement, label: string) =>
  within(card).getByText(label).parentElement as HTMLElement;

describe('HTR phiếu hẹn: nội dung', () => {
  it('HTR-01 WZ-11 `DaXacNhan` cọc 0đ: phiếu đủ trường (có chức danh bác sĩ, địa chỉ chi nhánh), không "Lý do khám", không câu hứa email hay thông báo', async () => {
    renderDonePage({
      before: (api) => {
        api.detail = makeDetail({ tienCoc: '0.00', lyDoKham: 'ho kéo dài' });
      },
    });

    await success();
    expect(screen.getByText(DONE_TEXT.successNote)).toBeInTheDocument();
    expect(screen.getByText(DONE_TEXT.codeLabel)).toBeInTheDocument();
    expect(screen.getByText('CP20261020001')).toBeInTheDocument();

    const details = detailsCard();
    expect(row(details, 'Dịch vụ')).toHaveTextContent('Khám tim mạch');
    expect(row(details, 'Bác sĩ')).toHaveTextContent('ThS.BS. Nguyễn Minh Anh');
    expect(row(details, 'Bác sĩ')).toHaveTextContent('Tim mạch');
    expect(row(details, 'Chi nhánh')).toHaveTextContent('CLINIX Quận 1');
    expect(row(details, 'Chi nhánh')).toHaveTextContent(
      '12 Nguyễn Huệ, Quận 1, TP. Hồ Chí Minh',
    );
    // 2026-10-20T01:00Z = 08:00 giờ Việt Nam, Thứ 3
    expect(row(details, 'Ngày & giờ khám')).toHaveTextContent(
      'Thứ 3, 20/10/2026',
    );
    expect(row(details, 'Ngày & giờ khám')).toHaveTextContent('08:00');
    expect(row(details, 'Người khám')).toHaveTextContent(
      'Nguyễn Văn A · Bản thân',
    );
    expect(within(details).queryByText('Lý do khám')).toBeNull();

    const cost = costCard();
    expect(row(cost, 'Giá khám')).toHaveTextContent('300.000đ');
    expect(within(cost).queryByText('Cọc yêu cầu')).toBeNull();
    expect(within(cost).queryByText('Thu tại quầy')).toBeNull();
    expect(within(cost).getByText('Không cần cọc')).toBeInTheDocument();
    expect(within(cost).getByText(DONE_TEXT.counterNote)).toBeInTheDocument();

    // Không hứa việc hệ thống chưa làm (B15) và không lộ lý do khám
    expect(document.body.textContent).not.toMatch(
      /email|thư điện tử|thông báo/i,
    );
    expect(document.body.textContent).not.toContain('ho kéo dài');
  });

  it.each([
    ['2026-10-19T16:59:59.000Z', 'Thứ 2, 19/10/2026', '23:59'],
    ['2026-10-19T17:00:00.000Z', 'Thứ 3, 20/10/2026', '00:00'],
  ])(
    'HTR-02 WZ-11 giờ Việt Nam ở biên ngày: %s ⇒ %s lúc %s (không theo múi giờ máy)',
    async (iso, date, time) => {
      renderDonePage({
        before: (api) => {
          api.detail = makeDetail({ thoiGian: iso });
        },
      });

      await success();
      const visit = row(detailsCard(), 'Ngày & giờ khám');
      expect(visit).toHaveTextContent(date);
      expect(visit).toHaveTextContent(time);
    },
  );

  it('HTR-03 H4 tiền là chuỗi: số lớn hơn 2^53 hiện nguyên vẹn, không qua `Number`', async () => {
    renderDonePage({
      before: (api) => {
        api.detail = makeDetail({
          giaSnapshot: '9007199254740993.00',
          tienCoc: '9007199254740991.00',
        });
      },
    });

    await success();
    const cost = costCard();
    expect(row(cost, 'Giá khám')).toHaveTextContent('9.007.199.254.740.993đ');
    expect(row(cost, 'Cọc yêu cầu')).toHaveTextContent(
      '9.007.199.254.740.991đ',
    );
  });

  it('HTR-03 UI6-13 H4 số lớn hơn 2^53 ở hàng "Cọc đã thanh toán" và "Thu tại quầy" hiện nguyên vẹn (dấu trừ đứng trước chuỗi của API)', async () => {
    renderDonePage({
      before: (api) => {
        api.detail = makeDetail({
          giaSnapshot: '9007199254740995.00',
          tienCoc: '9007199254740991.00',
          thanhToan: {
            daThu: '9007199254740991.00',
            conPhaiThu: '4.00',
          },
        });
      },
    });

    await success();
    const cost = costCard();
    expect(row(cost, 'Cọc đã thanh toán')).toHaveTextContent(
      '−9.007.199.254.740.991đ',
    );
    expect(row(cost, 'Thu tại quầy')).toHaveTextContent('4đ');
  });

  it('HTR-04 H4 Q20 cọc > 0, `thanhToan = null`: có "Cọc yêu cầu" nhưng KHÔNG có "Thu tại quầy" hay "Đã thu", và không số nào ngoài hai chuỗi của API', async () => {
    renderDonePage({
      before: (api) => {
        api.detail = makeDetail({ tienCoc: '100000.00', thanhToan: null });
      },
    });

    await success();
    const cost = costCard();
    expect(row(cost, 'Cọc yêu cầu')).toHaveTextContent('100.000đ');
    expect(within(cost).queryByText('Thu tại quầy')).toBeNull();
    expect(within(cost).queryByText('Đã thu')).toBeNull();
    expect(within(cost).queryByText('Cọc đã thanh toán')).toBeNull();
    expect(within(cost).queryByText('Không cần cọc')).toBeNull();
    // Chỉ "Giá khám" 300.000đ và "Cọc yêu cầu" 100.000đ: không có 200.000đ (giá trừ cọc) tính ở client
    expect(
      within(cost)
        .getAllByText(/^\d[\d.]*đ$/)
        .map((node) => node.textContent),
    ).toEqual(['300.000đ', '100.000đ']);
  });

  it('HTR-05 UI6-13 H4 `thanhToan` có và cọc dương: MỘT hàng "Cọc đã thanh toán" (= `daThu`) và "Thu tại quầy" (= `conPhaiThu`) đúng chuỗi của cổng `payment` (không đổi chỗ hai khoá); không còn "Đã thu", "Cọc yêu cầu"', async () => {
    renderDonePage({
      before: (api) => {
        api.detail = makeDetail({
          thanhToan: {
            daThu: '9007199254740993.00',
            conPhaiThu: '9007199254740995.00',
          },
        });
      },
    });

    await success();
    const cost = costCard();
    expect(row(cost, 'Cọc đã thanh toán')).toHaveTextContent(
      '−9.007.199.254.740.993đ',
    );
    expect(row(cost, 'Thu tại quầy')).toHaveTextContent(
      '9.007.199.254.740.995đ',
    );
    expect(row(cost, 'Thu tại quầy')).not.toHaveTextContent(
      '9.007.199.254.740.993đ',
    );
    expect(within(cost).queryByText('Đã thu')).toBeNull();
    expect(within(cost).queryByText('Cọc yêu cầu')).toBeNull();
  });

  it('HTR-06 WZ-09 `lyDoKham` và khoá thừa của thân KHÔNG xuất hiện trong DOM', async () => {
    renderDonePage({
      before: (api) => {
        api.detail = {
          ...makeDetail({ lyDoKham: 'LY-DO-NHAN-DANG' }),
          khoaThua: 'GIA-TRI-THUA-NHAN-DANG',
        };
      },
    });

    await success();
    expect(document.body.textContent).not.toContain('LY-DO-NHAN-DANG');
    expect(document.body.textContent).not.toContain('GIA-TRI-THUA-NHAN-DANG');
  });

  it('HTR-08 WZ-11 mã lịch hẹn lấy từ API, không từ URL (URL chữ thường ⇒ hiện chữ hoa của API)', async () => {
    const lower = DONE_CODE.toLowerCase();
    const { api } = renderDonePage({
      path: bookingDonePath(lower),
      before: (fake) => {
        fake.detail = makeDetail({ maLichHen: DONE_CODE });
      },
    });

    await success();
    expect(screen.getByText(DONE_CODE)).toBeInTheDocument();
    expect(screen.queryByText(lower)).toBeNull();
    expect(api.requests[0].path).toBe(`/patient/appointments/${lower}`);
  });
});

describe('UI6 phiếu hẹn: bác sĩ, chi nhánh, người khám (B6-02, B6-03)', () => {
  it.each([
    ['ThS_BS', 'ThS.BS. Nguyễn Minh Anh'],
    ['TS_BS', 'TS.BS. Nguyễn Minh Anh'],
    ['BS', 'BS. Nguyễn Minh Anh'],
    ['BS_CKI', 'BS.CKI Nguyễn Minh Anh'],
    ['BS_CKII', 'BS.CKII Nguyễn Minh Anh'],
    ['PGS_TS_BS', 'PGS.TS.BS. Nguyễn Minh Anh'],
    ['GS_TS_BS', 'GS.TS.BS. Nguyễn Minh Anh'],
    // Mã lạ (API thêm chức danh mới): hiện nguyên mã, không vỡ trang
    ['ChucDanhLa', 'ChucDanhLa. Nguyễn Minh Anh'],
  ])(
    'UI6-10 B6-02 chức danh %s ⇒ "%s" (CKI, CKII không chấm); chuyên khoa vẫn ở dòng phụ',
    async (chucDanhBacSi, expected) => {
      renderDonePage({
        before: (api) => {
          api.detail = makeDetail({ chucDanhBacSi });
        },
      });

      await success();
      const [name, note] = Array.from(
        row(detailsCard(), 'Bác sĩ').querySelectorAll('dd'),
      );
      expect(name.textContent).toBe(expected);
      expect(note).toHaveTextContent('Tim mạch');
    },
  );

  it('UI6-10 B6-02 địa chỉ chi nhánh là dòng phụ dưới tên chi nhánh và xuống dòng được với chuỗi dài viết liền', async () => {
    const longAddress = 'D'.repeat(120);
    renderDonePage({
      before: (api) => {
        api.detail = makeDetail({ diaChiChiNhanh: longAddress });
      },
    });

    await success();
    const branch = row(detailsCard(), 'Chi nhánh');
    const [name, address] = Array.from(branch.querySelectorAll('dd'));
    expect(name).toHaveTextContent('CLINIX Quận 1');
    expect(address).toHaveTextContent(longAddress);
    expect(address).toHaveClass('break-words');
  });

  it.each(['', '   '])(
    'UI6-10 B6-02 ca biên: địa chỉ %j ⇒ không có dòng phụ, chỉ còn tên chi nhánh',
    async (diaChiChiNhanh) => {
      renderDonePage({
        before: (api) => {
          api.detail = makeDetail({ diaChiChiNhanh });
        },
      });

      await success();
      const branch = row(detailsCard(), 'Chi nhánh');
      expect(branch.querySelectorAll('dd')).toHaveLength(1);
      expect(branch).toHaveTextContent('CLINIX Quận 1');
    },
  );

  it.each([
    ['Cha', 'Cha'],
    ['Me', 'Mẹ'],
    ['Vo', 'Vợ'],
    ['Chong', 'Chồng'],
    ['Con', 'Con'],
    ['AnhChiEm', 'Anh/Chị/Em'],
    ['OngBa', 'Ông/Bà'],
    ['Khac', 'Khác'],
  ])(
    'UI6-11 B6-03 người thân có quan hệ %s ⇒ "Bùi Minh Khoa · %s"',
    async (moiQuanHe, label) => {
      renderDonePage({
        before: (api) => {
          api.detail = makeDetail({
            nguoiKham: { hoTen: 'Bùi Minh Khoa', laBanThan: false, moiQuanHe },
          });
        },
      });

      await success();
      expect(
        row(detailsCard(), 'Người khám').querySelector('dd')?.textContent,
      ).toBe(`Bùi Minh Khoa · ${label}`);
    },
  );

  it.each([
    ['mã lạ', 'HangXom'],
    ['không có mã', null],
  ])(
    'UI6-11 B6-03 ca âm: người thân %s ⇒ "Người thân", không lộ mã thô',
    async (_name, moiQuanHe) => {
      renderDonePage({
        before: (api) => {
          api.detail = makeDetail({
            nguoiKham: { hoTen: 'Bùi Minh Khoa', laBanThan: false, moiQuanHe },
          });
        },
      });

      await success();
      expect(
        row(detailsCard(), 'Người khám').querySelector('dd')?.textContent,
      ).toBe('Bùi Minh Khoa · Người thân');
      expect(document.body.textContent).not.toContain('HangXom');
    },
  );

  it('UI6-11 B6-03 ca biên: bản thân luôn ghi "Bản thân" dù trường quan hệ có giá trị; tên người khám dài viết liền xuống dòng được', async () => {
    const longName = 'N'.repeat(80);
    renderDonePage({
      before: (api) => {
        api.detail = makeDetail({
          nguoiKham: { hoTen: longName, laBanThan: true, moiQuanHe: 'Con' },
        });
      },
    });

    await success();
    const person = row(detailsCard(), 'Người khám');
    expect(person.querySelector('dd')?.textContent).toBe(
      `${longName} · Bản thân`,
    );
    expect(person.querySelector('dd')).toHaveClass('break-words');
  });

  it('UI6-16 tràn ngang (đo ở Chromium 390 px, Đại duyệt 02/12/2026): lưới của phiếu có cột đơn `grid-cols-1` dưới lg để chuỗi dài viết liền không phình cột; hai thẻ nằm cùng lưới', async () => {
    renderDonePage({
      before: (api) => {
        api.detail = makeDetail({
          bacSi: 'B'.repeat(80),
          diaChiChiNhanh: 'D'.repeat(120),
        });
      },
    });

    await success();
    const grid = detailsCard().parentElement as HTMLElement;
    expect(costCard().parentElement).toBe(grid);
    expect(grid).toHaveClass(
      'grid',
      'grid-cols-1',
      'lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]',
    );
  });
});

describe('UI6 phiếu hẹn: thẻ Chi phí một hàng cọc (B6-05)', () => {
  // Mọi số tiền hiện trên thẻ, theo thứ tự trên màn hình
  const moneyOf = (card: HTMLElement) =>
    within(card)
      .getAllByText(/^−?\d[\d.]*đ$/)
      .map((node) => node.textContent);

  it.each([
    ['chưa có `thanhToan`', null, ['300.000đ']],
    [
      '`thanhToan` có, chưa thu đồng nào',
      { daThu: '0.00', conPhaiThu: '300000.00' },
      ['300.000đ', '300.000đ'],
    ],
  ])(
    'UI6-12 B6-05 dịch vụ không cọc, %s ⇒ "Không cần cọc", không số cọc, không "Cọc yêu cầu", "Cọc đã thanh toán", "Đã thu"',
    async (_name, thanhToan, money) => {
      renderDonePage({
        before: (api) => {
          api.detail = makeDetail({ tienCoc: '0.00', thanhToan });
        },
      });

      await success();
      const cost = costCard();
      expect(within(cost).getByText('Không cần cọc')).toBeInTheDocument();
      expect(within(cost).queryByText('Cọc yêu cầu')).toBeNull();
      expect(within(cost).queryByText('Cọc đã thanh toán')).toBeNull();
      expect(within(cost).queryByText('Đã thu')).toBeNull();
      expect(moneyOf(cost)).toEqual(money);
    },
  );

  it('UI6-13 B6-05 cọc đã thu: ĐÚNG MỘT hàng cọc "Cọc đã thanh toán −100.000đ" màu xanh, rồi "Thu tại quầy" 200.000đ; không "Đã thu", không "Cọc yêu cầu", không "Không cần cọc"', async () => {
    renderDonePage({
      before: (api) => {
        api.detail = makeDetail({
          tienCoc: '100000.00',
          thanhToan: { daThu: '100000.00', conPhaiThu: '200000.00' },
        });
      },
    });

    await success();
    const cost = costCard();
    const deposit = row(cost, 'Cọc đã thanh toán');
    expect(deposit).toHaveTextContent('−100.000đ');
    expect(deposit.querySelector('dd')).toHaveClass('text-success');
    expect(row(cost, 'Thu tại quầy')).toHaveTextContent('200.000đ');
    expect(within(cost).queryByText('Đã thu')).toBeNull();
    expect(within(cost).queryByText('Cọc yêu cầu')).toBeNull();
    expect(within(cost).queryByText('Không cần cọc')).toBeNull();
    expect(moneyOf(cost)).toEqual(['300.000đ', '−100.000đ', '200.000đ']);
  });

  it('UI6-14 B6-05 ca biên (Q20): cọc dương mà `daThu` bằng 0 ⇒ giữ "Cọc yêu cầu" (không khẳng định đã thu), "Thu tại quầy" vẫn là `conPhaiThu` của API', async () => {
    renderDonePage({
      before: (api) => {
        api.detail = makeDetail({
          tienCoc: '100000.00',
          thanhToan: { daThu: '0.00', conPhaiThu: '300000.00' },
        });
      },
    });

    await success();
    const cost = costCard();
    expect(row(cost, 'Cọc yêu cầu')).toHaveTextContent('100.000đ');
    expect(within(cost).queryByText('Cọc đã thanh toán')).toBeNull();
    expect(row(cost, 'Thu tại quầy')).toHaveTextContent('300.000đ');
    expect(moneyOf(cost)).toEqual(['300.000đ', '100.000đ', '300.000đ']);
  });
});

describe('HTR hai nút (WZ-11)', () => {
  it('HTR-07 WZ-11 đúng hai liên kết trong khối nút, nhãn và đích từ hằng; không có "Quay lại"; thanh bước không có liên kết', async () => {
    renderDonePage();

    await success();
    const next = screen.getByRole('navigation', { name: DONE_TEXT.nextLabel });
    const links = within(next).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual([
      DONE_TEXT.home,
      DONE_TEXT.myAppointments,
    ]);
    expect(links[0]).toHaveAttribute('href', HOME_PATH);
    expect(links[1]).toHaveAttribute('href', PATIENT_APPOINTMENTS_PATH);

    expect(screen.queryByRole('link', { name: /Quay lại/ })).toBeNull();
    expect(
      within(
        screen.getByRole('navigation', { name: 'Các bước đặt lịch' }),
      ).queryAllByRole('link'),
    ).toHaveLength(0);
  });

  it.each([
    [DONE_TEXT.home, HOME_MARK],
    [DONE_TEXT.myAppointments, LIST_MARK],
  ])('HTR-07 WZ-11 bấm "%s" tới đúng đích', async (name, mark) => {
    renderDonePage();

    await success();
    fireEvent.click(screen.getByRole('link', { name }));
    expect(await screen.findByText(mark)).toBeInTheDocument();
  });
});

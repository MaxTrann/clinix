import {
  appointmentBackState,
  type AppointmentBackSource,
} from '../../../../shared/routes/appointment-back';
import { sourceBackOf, type BackTargets } from './source-back';

// Góp ý khảo sát 18/12/2026 (mục 4): hàm tra đích "Quay lại" dùng chung cho chi tiết lịch hẹn của Bác sĩ, Lễ tân, Quản trị viên. Mã SBK-nn là [đề xuất]. Bảng đích thật của từng vai trò ở
// `<vai trò>/detail/*-back.test.tsx` (SBK-2x đến SBK-4x); ở đây dùng bảng mẫu để chỉ kiểm LUẬT tra.
const TARGETS: BackTargets = {
  TongQuan: { pathname: '/mau', label: 'Tổng quan mẫu' },
  ThongBao: { pathname: '/mau/thong-bao', label: 'Thông báo mẫu' },
};
const LIST = { pathname: '/mau/lich-hen', label: 'Danh sách mẫu' };

describe('SBK-01 khoá có trong bảng của vai trò', () => {
  it('SBK-01 ⇒ đích và nhãn của bảng, kèm `backSearch` (rỗng nếu vắng)', () => {
    expect(
      sourceBackOf(appointmentBackState('TongQuan'), TARGETS, LIST),
    ).toStrictEqual({
      to: { pathname: '/mau', search: '' },
      label: 'Tổng quan mẫu',
    });
    expect(
      sourceBackOf(
        appointmentBackState('ThongBao', '?loc=chua-doc&trang=2'),
        TARGETS,
        LIST,
      ),
    ).toStrictEqual({
      to: { pathname: '/mau/thong-bao', search: '?loc=chua-doc&trang=2' },
      label: 'Thông báo mẫu',
    });
  });

  it('SBK-01 khoá có trong bảng thắng `listSearch` đi kèm (danh sách chỉ là đường lùi khi không có nơi nguồn hợp lệ)', () => {
    expect(
      sourceBackOf(
        { ...appointmentBackState('TongQuan'), listSearch: '?trang=3' },
        TARGETS,
        LIST,
      ).label,
    ).toBe('Tổng quan mẫu');
  });
});

describe('SBK-02 về danh sách như cũ', () => {
  it('SBK-02 khoá hợp lệ của hệ thống nhưng KHÔNG có trong bảng của vai trò này (ví dụ HoSoKham của Bệnh nhân) ⇒ danh sách, kể cả khi có `listSearch`', () => {
    expect(
      sourceBackOf(appointmentBackState('HoSoKham', '?ca=CP1'), TARGETS, LIST),
    ).toStrictEqual({
      to: { pathname: '/mau/lich-hen', search: '' },
      label: 'Danh sách mẫu',
    });
    expect(
      sourceBackOf(
        { ...appointmentBackState('HoSoKham', '?ca=CP1'), listSearch: '?x=1' },
        TARGETS,
        LIST,
      ).to,
    ).toStrictEqual({ pathname: '/mau/lich-hen', search: '?x=1' });
  });

  it('SBK-02 không state, state rỗng, `listSearch` hợp lệ ⇒ danh sách (kèm bộ lọc nếu có)', () => {
    expect(sourceBackOf(undefined, TARGETS, LIST).to).toStrictEqual({
      pathname: '/mau/lich-hen',
      search: '',
    });
    expect(sourceBackOf({}, TARGETS, LIST).label).toBe('Danh sách mẫu');
    expect(
      sourceBackOf({ listSearch: '?trang=2&trangThai=DaHuy' }, TARGETS, LIST)
        .to,
    ).toStrictEqual({
      pathname: '/mau/lich-hen',
      search: '?trang=2&trangThai=DaHuy',
    });
  });

  it.each([
    ['khoá lạ', { backFrom: 'Admin' }],
    ['đường dẫn thay cho khoá', { backFrom: '/admin' }],
    ['địa chỉ ngoài', { backFrom: 'https://evil.example/' }],
    [
      'khoá hợp lệ, search là đường dẫn',
      { backFrom: 'TongQuan', backSearch: '/admin?x=1' },
    ],
    [
      'khoá hợp lệ, search là địa chỉ ngoài',
      { backFrom: 'ThongBao', backSearch: 'https://evil.example' },
    ],
    ['khoá hợp lệ, search sai kiểu', { backFrom: 'TongQuan', backSearch: 5 }],
    ['chuỗi', 'TongQuan'],
    ['mảng', [{ backFrom: 'TongQuan' }]],
    ['null', null],
    ['số', 7],
  ])(
    'SBK-02 state hỏng (%s) ⇒ danh sách, không bao giờ tới nơi lạ',
    (_name, state) => {
      const back = sourceBackOf(state, TARGETS, LIST);
      expect(back.to).toStrictEqual({ pathname: '/mau/lich-hen', search: '' });
      expect(back.label).toBe('Danh sách mẫu');
    },
  );

  it('SBK-03 đường dẫn luôn từ bảng: state mang đường dẫn khác không ảnh hưởng', () => {
    const back = sourceBackOf(
      {
        backFrom: 'TongQuan',
        backSearch: '?a=1',
        pathname: '/admin/nguoi-dung',
      },
      TARGETS,
      LIST,
    );
    expect(back.to).toStrictEqual({ pathname: '/mau', search: '?a=1' });
  });

  it('SBK-03 bảng rỗng (vai trò chưa có nơi nguồn nào) ⇒ mọi khoá hợp lệ đều về danh sách', () => {
    const keys: AppointmentBackSource[] = ['TongQuan', 'HoSoKham', 'ThongBao'];
    for (const key of keys)
      expect(
        sourceBackOf(appointmentBackState(key, '?x=1'), {}, LIST).label,
      ).toBe('Danh sách mẫu');
  });
});

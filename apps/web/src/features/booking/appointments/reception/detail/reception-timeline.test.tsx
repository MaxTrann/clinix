import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  cleanUpReceptionPage,
  openReceptionDetail,
} from '../../../testing/reception-harness';
import { NO_MILESTONE_TEXT } from '../../common/status-notes';
import { DETAIL_TEXT } from './detail-messages';

afterEach(cleanUpReceptionPage);

function timeline() {
  const heading = screen.getByRole('heading', {
    name: DETAIL_TEXT.sections.timeline,
  });
  return heading.closest('section')!;
}

describe('timeline chi tiết lịch hẹn Lễ tân', () => {
  it('RTL-01 hiện mốc API theo giờ Việt Nam; bước hoàn thành chưa tới giữ đúng trạng thái', async () => {
    await openReceptionDetail({
      trangThai: 'DaTiepDon',
      chuyenDuoc: [],
      moc: {
        xacNhan: '2026-12-15T06:54:00.000Z',
        tiepDon: '2026-12-15T06:56:00.000Z',
        hoanThanh: null,
      },
    });
    const card = timeline();
    expect(within(card).getByText('13:54 15/12')).toBeInTheDocument();
    expect(within(card).getByText('13:56 15/12')).toBeInTheDocument();
    expect(within(card).getByText('Chưa đến')).toBeInTheDocument();
    const current = card.querySelector('[aria-current="step"]');
    expect(current).toHaveTextContent('Đã tiếp đón');
    expect(current).toHaveTextContent('13:56 15/12');
    const cost = screen.getByRole('heading', {
      name: DETAIL_TEXT.sections.cost,
    });
    expect(
      cost.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('RTL-02 lịch cũ đã hoàn thành nhưng thiếu mốc không suy giờ từ thời gian hẹn', async () => {
    await openReceptionDetail({
      trangThai: 'HoanThanh',
      chuyenDuoc: [],
      moc: { xacNhan: null, tiepDon: null, hoanThanh: null },
    });
    const card = timeline();
    expect(within(card).getAllByText(NO_MILESTONE_TEXT)).toHaveLength(3);
    expect(within(card).queryByText('Chưa đến')).toBeNull();
    expect(card.querySelector('[aria-current="step"]')).toHaveTextContent(
      'Hoàn thành',
    );
  });
});

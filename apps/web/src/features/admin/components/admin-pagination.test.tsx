import { fireEvent, render, screen } from '@testing-library/react';
import { AdminPagination } from './admin-pagination';

// AF1-11 (PR1 mục 6): một component phân trang cho AdminTable và hai tab của Loại dịch vụ khám; chữ "Hiển thị a–b trên c"
// [đề xuất], trang vượt biên được kẹp lại, nút ở biên bị vô hiệu.

function renderPagination(page: number, pageSize: number, total: number) {
  const onPageChange = vi.fn();
  render(
    <AdminPagination
      page={page}
      pageSize={pageSize}
      total={total}
      onPageChange={onPageChange}
    />,
  );
  return onPageChange;
}

describe('AdminPagination (AF1-11)', () => {
  it('trang đầu: chữ "Hiển thị 1 – 10 trên 11", Trước bị vô hiệu, Sau gọi trang 2', () => {
    const onPageChange = renderPagination(1, 10, 11);

    expect(screen.getByText('Hiển thị 1 – 10 trên 11')).toBeInTheDocument();
    expect(screen.getByText('Trang 1 / 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Trang trước' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Trang sau' }));
    expect(onPageChange).toHaveBeenCalledExactlyOnceWith(2);
  });

  it('trang cuối chỉ có một dòng: "Hiển thị 11 – 11 trên 11", Sau bị vô hiệu, Trước gọi trang 1', () => {
    const onPageChange = renderPagination(2, 10, 11);

    expect(screen.getByText('Hiển thị 11 – 11 trên 11')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Trang sau' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Trang trước' }));
    expect(onPageChange).toHaveBeenCalledExactlyOnceWith(1);
  });

  it('trang giữa của ba trang: cả hai nút bấm được', () => {
    renderPagination(2, 10, 25);

    expect(screen.getByText('Hiển thị 11 – 20 trên 25')).toBeInTheDocument();
    expect(screen.getByText('Trang 2 / 3')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Trang trước' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Trang sau' })).toBeEnabled();
  });

  it('không có dữ liệu: "Hiển thị 0 trên 0", Trang 1 / 1, cả hai nút bị vô hiệu', () => {
    renderPagination(1, 10, 0);

    expect(screen.getByText('Hiển thị 0 trên 0')).toBeInTheDocument();
    expect(screen.getByText('Trang 1 / 1')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Trang trước' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Trang sau' })).toBeDisabled();
  });

  it('trang vượt biên (người khác xóa dữ liệu) được kẹp về trang cuối, Trước gọi trang kề', () => {
    const onPageChange = renderPagination(5, 10, 11);

    expect(screen.getByText('Hiển thị 11 – 11 trên 11')).toBeInTheDocument();
    expect(screen.getByText('Trang 2 / 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Trang sau' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Trang trước' }));
    expect(onPageChange).toHaveBeenCalledExactlyOnceWith(1);
  });

  it('kích thước trang 0 hoặc tổng âm không chia cho 0 và không in số âm', () => {
    renderPagination(1, 0, -3);

    expect(screen.getByText('Hiển thị 0 trên 0')).toBeInTheDocument();
    expect(screen.getByText('Trang 1 / 1')).toBeInTheDocument();
  });

  it('dòng "Hiển thị" nằm trong vùng aria-live lịch sự để đọc lại khi đổi trang', () => {
    renderPagination(1, 10, 11);

    expect(screen.getByText('Hiển thị 1 – 10 trên 11')).toHaveAttribute(
      'aria-live',
      'polite',
    );
  });
});

describe('AdminPagination: trang vượt cuối sau khi xử lý mục cuối (rà soát mục 10)', () => {
  const view = (
    page: number,
    total: number,
    rowCount: number,
    onPageChange: (page: number) => void,
  ) => (
    <AdminPagination
      page={page}
      pageSize={10}
      total={total}
      rowCount={rowCount}
      onPageChange={onPageChange}
    />
  );

  it('trang 2 rỗng mà còn 10 dòng ⇒ gọi MỘT lần về trang 1, vẽ lại không gọi thêm', () => {
    const onPageChange = vi.fn();
    const { rerender } = render(view(2, 10, 0, onPageChange));
    rerender(view(2, 10, 0, (page) => onPageChange(page)));
    expect(onPageChange).toHaveBeenCalledExactlyOnceWith(1);
  });

  it('trang 5 rỗng mà còn 25 dòng ⇒ về trang cuối (3)', () => {
    const onPageChange = vi.fn();
    render(view(5, 25, 0, onPageChange));
    expect(onPageChange).toHaveBeenCalledExactlyOnceWith(3);
  });

  it('không còn dòng nào ⇒ về trang 1', () => {
    const onPageChange = vi.fn();
    render(view(3, 0, 0, onPageChange));
    expect(onPageChange).toHaveBeenCalledExactlyOnceWith(1);
  });

  it.each([
    ['đang ở trang 1 rỗng', 1, 0, 0],
    ['trang còn dòng', 2, 11, 1],
    ['trang rỗng nhưng chưa vượt cuối', 2, 25, 0],
    ['dữ liệu cũ còn dòng trong lúc số tổng đã nhỏ đi', 3, 5, 10],
  ])('%s ⇒ không tự đổi trang', (_name, page, total, rowCount) => {
    const onPageChange = vi.fn();
    render(view(page, total, rowCount, onPageChange));
    expect(onPageChange).not.toHaveBeenCalled();
  });
});

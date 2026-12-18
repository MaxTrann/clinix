import { useLayoutEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router';
import { BackToListLink } from '../back-to-list-link';
import { PUBLIC_CONTAINER } from '../layout';
import type { InfoPageContent, InfoSection } from './info-content';

// react-router giữ nguyên vị trí cuộn khi đổi route, nên đi từ cuối trang khác (chân trang, khối hỗ trợ ở Ví) sẽ rơi giữa trang mới.
// Không dùng `<ScrollRestoration />` cho cả ứng dụng: nó kéo lên đầu cả khi trang chỉ đổi bộ lọc trên URL.
// Đường dẫn có `#mục` (ví dụ `#vi` từ Ví): trang vẫn mở ở ĐẦU TRANG, không cuộn tới mục (đổi theo góp ý của Trung, 18/12/2026; trước đây cuộn tới mục);
// mục được tô nổi bật ở `Section` để người đọc thấy phần mình cần.
function useScrollToTop() {
  const { key, hash } = useLocation();
  const navigationType = useNavigationType();
  useLayoutEffect(() => {
    // POP (nút Quay lại, tải lại trang): để trình duyệt giữ vị trí cũ
    if (navigationType !== 'POP') window.scrollTo(0, 0);
  }, [key, hash, navigationType]);
}

// Mục được tô nổi bật khi đường dẫn có `#<mã mục>` đúng mục đó: nền nhạt và vạch trái màu thương hiệu (không dựa vào màu một mình: có thêm vạch và `aria-current`).
// `-mx-4 px-4` giữ chữ thẳng hàng với các mục khác dù mục có nền.
const HIGHLIGHT_CLASS =
  '-mx-4 rounded-lg border-l-4 border-brand bg-brand-soft px-4 py-4';

function Section({
  section,
  highlighted,
}: {
  section: InfoSection;
  highlighted: boolean;
}) {
  return (
    <section
      id={section.id}
      aria-current={highlighted ? 'location' : undefined}
      className={highlighted ? `mt-8 ${HIGHLIGHT_CLASS}` : 'mt-8'}
    >
      {section.heading && (
        <h2 className="text-lg font-semibold text-gray-900">
          {section.heading}
        </h2>
      )}
      {section.paragraphs?.map((text) => (
        <p key={text} className="mt-3">
          {text}
        </p>
      ))}
      {section.bullets && (
        <ul className="mt-3 list-disc space-y-2 pl-5">
          {section.bullets.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
      )}
    </section>
  );
}

// Khung chung của bốn trang thông tin: tiêu đề, các mục, phần hỏi đáp. Chưa có frame Figma cho bốn trang này nên theo kiểu chữ của
// các trang công khai sẵn có, cột đọc hẹp trong khung 1200 px.
// Nút quay lại ở đầu bài (góp ý của Trung, 18/12/2026): có lịch sử trong ứng dụng thì lùi một bước về nơi vừa ở (Ví, chân trang…), mở thẳng thì "Về trang chủ".
export function InfoPageLayout({ content }: { content: InfoPageContent }) {
  useScrollToTop();
  const { hash } = useLocation();
  return (
    <main className={`${PUBLIC_CONTAINER} py-10`}>
      <article className="mx-auto max-w-3xl leading-relaxed text-gray-700">
        <BackToListLink fallbackTo="/" fallbackLabel="Về trang chủ" />
        <h1 className="mt-2 text-3xl font-bold text-gray-900">
          {content.title}
        </h1>
        {content.sections?.map((section, index) => (
          <Section
            key={section.heading ?? index}
            section={section}
            highlighted={section.id !== undefined && hash === `#${section.id}`}
          />
        ))}
        {content.questions && (
          <div className="mt-8 divide-y divide-gray-200 rounded-2xl border border-gray-200 bg-white">
            {content.questions.map(({ question, answer }) => (
              // `<details>` của trình duyệt: bấm, Enter, Space đều mở được mà không cần state
              <details key={question}>
                <summary className="cursor-pointer px-4 py-3 font-medium text-gray-900">
                  {question}
                </summary>
                <p className="px-4 pb-4">{answer}</p>
              </details>
            ))}
          </div>
        )}
      </article>
    </main>
  );
}

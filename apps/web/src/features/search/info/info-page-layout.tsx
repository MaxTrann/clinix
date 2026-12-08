import { useLayoutEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router';
import { PUBLIC_CONTAINER } from '../layout';
import type { InfoPageContent, InfoSection } from './info-content';

// react-router giữ nguyên vị trí cuộn khi đổi route, nên đi từ cuối trang khác (chân trang, khối hỗ trợ ở Ví) sẽ rơi giữa trang mới.
// Không dùng `<ScrollRestoration />` cho cả ứng dụng: nó kéo lên đầu cả khi trang chỉ đổi bộ lọc trên URL.
function useScrollToTarget() {
  const { key, hash } = useLocation();
  const navigationType = useNavigationType();
  useLayoutEffect(() => {
    // Trang dựng bằng JavaScript nên trình duyệt không tự cuộn tới `#...` được
    const target = hash ? document.getElementById(hash.slice(1)) : null;
    if (target) target.scrollIntoView();
    // POP (nút Quay lại, tải lại trang): để trình duyệt giữ vị trí cũ
    else if (navigationType !== 'POP') window.scrollTo(0, 0);
  }, [key, hash, navigationType]);
}

function Section({ section }: { section: InfoSection }) {
  return (
    <section id={section.id} className="mt-8 scroll-mt-4">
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
export function InfoPageLayout({ content }: { content: InfoPageContent }) {
  useScrollToTarget();
  return (
    <main className={`${PUBLIC_CONTAINER} py-10`}>
      <article className="mx-auto max-w-3xl leading-relaxed text-gray-700">
        <h1 className="text-3xl font-bold text-gray-900">{content.title}</h1>
        {content.sections?.map((section, index) => (
          <Section key={section.heading ?? index} section={section} />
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

import type { ChatbotConfig } from '../config/chatbot.config.js';
import type { AiProvider } from './ai-provider.js';
import { GeminiProvider } from './gemini.provider.js';
import { GroqProvider } from './groq.provider.js';
import type { HttpTransport } from './http-transport.js';

export interface ProviderFactoryInput {
  readonly config: ChatbotConfig;
  readonly nodeEnv: string;
  readonly transport: HttpTransport;
}

/**
 * Nhà máy provider, theo thứ tự lớp: Gemini rồi Groq (đảo lại Q1 ngày 23/12/2026).
 * Lý do (BOTAI_001): đo 18/12/2026 trên các câu hỏi giá, giờ, bác sĩ, Groq 0/6 ra giá còn Gemini 6/6 đúng;
 * hỏi lại đúng câu của lỗi thì Groq đúng 1/9, Gemini 5/5. Chi tiết và đánh đổi ở ADR 0007 mục "Cập nhật 23/12/2026".
 * `NODE_ENV=test` thì KHÔNG tạo provider nào, dù có khoá (CFG-03, T11): CI không có khoá và không bao giờ gọi AI thật.
 * Test cần một lớp thì tự dựng `FakeProvider` hay adapter với transport giả. Đây là chỗ DUY NHẤT tạo adapter thật.
 */
export function createAiProviders(input: ProviderFactoryInput): AiProvider[] {
  const { config, nodeEnv, transport } = input;
  if (nodeEnv === 'test') return [];
  return [
    new GeminiProvider(
      { enabled: config.enabled, ...config.gemini },
      transport,
    ),
    new GroqProvider({ enabled: config.enabled, ...config.groq }, transport),
  ];
}

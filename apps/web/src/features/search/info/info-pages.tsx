import {
  ABOUT_CONTENT,
  FAQ_CONTENT,
  PRIVACY_CONTENT,
  TERMS_CONTENT,
} from './info-content';
import { InfoPageLayout } from './info-page-layout';

export const AboutPage = () => <InfoPageLayout content={ABOUT_CONTENT} />;
export const FaqPage = () => <InfoPageLayout content={FAQ_CONTENT} />;
export const PrivacyPage = () => <InfoPageLayout content={PRIVACY_CONTENT} />;
export const TermsPage = () => <InfoPageLayout content={TERMS_CONTENT} />;

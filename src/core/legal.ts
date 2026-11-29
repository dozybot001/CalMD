// 隐私政策与用户协议：原文在 docs/legal/，随应用一起打包，按界面语言取中文或英文
import privacyEn from '../../docs/legal/privacy.en.md?raw';
import privacyZh from '../../docs/legal/privacy.zh-CN.md?raw';
import termsEn from '../../docs/legal/terms.en.md?raw';
import termsZh from '../../docs/legal/terms.zh-CN.md?raw';
import type { Lang } from './i18n';

export type LegalDocId = 'privacy' | 'terms';

const LEGAL_DOCS: Record<LegalDocId, Record<Lang, string>> = {
  privacy: { zh: privacyZh, en: privacyEn },
  terms: { zh: termsZh, en: termsEn },
};

export function getLegalDoc(id: LegalDocId, lang: Lang): string {
  return LEGAL_DOCS[id][lang];
}

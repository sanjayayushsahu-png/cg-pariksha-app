export interface ClusterOption {
  id: number;
  en: string;
  hi: string;
}

/**
 * All 44 Clusters (संकुल केंद्र) of Block Saja, District Bemetara (Chhattisgarh)
 */
export const SAJA_CLUSTERS: ClusterOption[] = [
  { id: 1, en: 'BANRANKA', hi: 'बनरंका' },
  { id: 2, en: 'BEEJA', hi: 'बीजा' },
  { id: 3, en: 'BELTARA', hi: 'बेलतरा' },
  { id: 4, en: 'BELGAON', hi: 'बेलगांव' },
  { id: 5, en: 'BHARDAKALA', hi: 'भरदाकला' },
  { id: 6, en: 'BHATGAON', hi: 'भाटगांव' },
  { id: 7, en: 'BORTARA', hi: 'बोरतरा' },
  { id: 8, en: 'BOYS DEVKAR', hi: 'बालक देवकर' },
  { id: 9, en: 'BOYS SAJA', hi: 'बालक साजा' },
  { id: 10, en: 'BOYS THANKHAMARIA', hi: 'बालक थानखम्हरिया' },
  { id: 11, en: 'CHECHANMETA', hi: 'चेचानमेटा' },
  { id: 12, en: 'CHILFI', hi: 'चिल्फी' },
  { id: 13, en: 'DANGANIYA', hi: 'डंगनिया' },
  { id: 14, en: 'DEORGAON', hi: 'देवरगांव' },
  { id: 15, en: 'GADADIH', hi: 'गड़ाडीह' },
  { id: 16, en: 'GHIVARI', hi: 'घिवरी' },
  { id: 17, en: 'GHOTWANI', hi: 'घोटवानी' },
  { id: 18, en: 'GIRLS DEVKAR', hi: 'कन्या देवकर' },
  { id: 19, en: 'GIRLS SAJA', hi: 'कन्या साजा' },
  { id: 20, en: 'GIRLS THANKHMARIA', hi: 'कन्या थानखम्हरिया' },
  { id: 21, en: 'GODMARRA', hi: 'गोडमर्रा' },
  { id: 22, en: 'HARDUA', hi: 'हरदुआ' },
  { id: 23, en: 'HATHMUDI', hi: 'हथमूड़ी' },
  { id: 24, en: 'HATRANKA', hi: 'हतरंका' },
  { id: 25, en: 'KARESARA', hi: 'करेसरा' },
  { id: 26, en: 'KEHAKA', hi: 'केहका' },
  { id: 27, en: 'KHAIRJHITIKALA', hi: 'खैरझिटीकला' },
  { id: 28, en: 'KANHERA', hi: 'कन्हेरा' },
  { id: 29, en: 'KHATI', hi: 'खाती' },
  { id: 30, en: 'KONGIYAKALA', hi: 'कोंगियाकला' },
  { id: 31, en: 'KOPEDABRI', hi: 'कोपेडबरी' },
  { id: 32, en: 'MOHTARA', hi: 'मोहतरा' },
  { id: 33, en: 'MOHGAON', hi: 'मोहगांव' },
  { id: 34, en: 'NAWGAONKALA', hi: 'नवगांव कला' },
  { id: 35, en: 'ODIYA', hi: 'ओड़िया' },
  { id: 36, en: 'PADUMSARA', hi: 'पदुमसरा' },
  { id: 37, en: 'PARASBOD', hi: 'परसबोड़' },
  { id: 38, en: 'PARPODI', hi: 'परपोड़ी' },
  { id: 39, en: 'PATHRRIKALA', hi: 'पथर्रीकला' },
  { id: 40, en: 'RANO', hi: 'रानो' },
  { id: 41, en: 'SAHASPUR', hi: 'सहसपुर' },
  { id: 42, en: 'SAIGONA', hi: 'सैगोना' },
  { id: 43, en: 'SUVARTALA', hi: 'सुवरतला' },
  { id: 44, en: 'THELKA', hi: 'ठेलका' },
];

export function findClusterByName(value: string): ClusterOption | undefined {
  const norm = value.trim().toLowerCase();
  if (!norm) return undefined;
  return SAJA_CLUSTERS.find(
    (c) => c.hi.toLowerCase() === norm || c.en.toLowerCase() === norm
  );
}

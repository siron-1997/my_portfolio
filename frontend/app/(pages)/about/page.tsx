import About from '@/components/about/About';
import { INTRODUCTION } from '@/constants/about';
import { SNS_LIST } from '@/constants/common';
import { websiteMetadata } from '@/services/workMetadata';

export const generateMetadata = websiteMetadata(
  '/about',
  'About',
  'Junpei Oueのプロフィール。経歴、個人開発、使っている技術を紹介します。',
);

const person = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: INTRODUCTION.title,
  sameAs: SNS_LIST.filter(({ alt }) =>
    ['X', 'Instagram', 'GitHub'].includes(alt),
  ).map(({ href }) => href),
};

export default function AboutPage() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(person).replace(/</g, '\\u003c'),
        }}
      />
      <About />
    </>
  );
}

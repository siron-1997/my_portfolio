import { ContactClient } from '@/components/contact';
import { websiteMetadata } from '@/services/workMetadata';

export const generateMetadata = websiteMetadata(
  '/contact',
  'Contact',
  '質問や制作の依頼を受け付ける、お問い合わせフォームです。',
);

export default function ContactPage() {
  return <ContactClient />;
}

import type { Meta, StoryObj } from '@storybook/nextjs-vite';
import { type FieldErrors, useForm, useWatch } from 'react-hook-form';

import ContactForm from '@/components/contact/ContactForm';
import {
  CONTACT_DEFAULT_VALUES,
  contactFormSchema,
  type ContactFormValues,
} from '@/constants/contact';
import type { ContactStep } from '@/types/contact';

const sample = {
  consent: true,
  name: '山田 花子',
  email: 'hanako@example.com',
  message:
    '作品を拝見しました。3Dモデルを使ったWebサイトの制作について、ご相談したいことがあります。',
};

type ExampleProps = {
  step: ContactStep;
  slow?: boolean;
  values?: ContactFormValues;
  validate?: boolean;
};

// 表示の見本だけを描画し、実際の送信処理は読み込まない。
function Example({
  step,
  slow = false,
  values = sample,
  validate,
}: ExampleProps) {
  const { register, control } = useForm<ContactFormValues>({
    defaultValues: values,
  });
  const inputs = useWatch({ control });
  const errors: FieldErrors<ContactFormValues> = {};
  if (validate) {
    const result = contactFormSchema.safeParse(inputs);
    for (const issue of result.error?.issues ?? []) {
      errors[issue.path[0] as keyof ContactFormValues] = {
        type: issue.code,
        message: issue.message,
      };
    }
  }
  return (
    <ContactForm
      step={step}
      slow={slow}
      register={register}
      control={control}
      errors={errors}
      onConfirm={(event) => event.preventDefault()}
      onEdit={() => {}}
      onSend={() => {}}
      focusName={() => {}}
    />
  );
}

const meta = {
  title: 'Components/Contact',
  component: Example,
  parameters: { layout: 'fullscreen', nextjs: { appDirectory: true } },
} satisfies Meta<typeof Example>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Input: Story = {
  name: '01 入力',
  args: { step: 'input', values: CONTACT_DEFAULT_VALUES },
};
export const Required: Story = {
  name: '02 未入力',
  args: { step: 'input', values: CONTACT_DEFAULT_VALUES, validate: true },
};
export const Format: Story = {
  name: '03 形式の誤り',
  args: {
    step: 'input',
    values: { ...sample, email: 'hanako@example' },
    validate: true,
  },
};
export const ConsentUnchecked: Story = {
  name: '同意欄・チェックなし',
  args: { step: 'input', values: { ...sample, consent: false } },
};
export const ConsentChecked: Story = {
  name: '同意欄・チェック済み',
  args: { step: 'input', values: sample },
};
export const ConsentError: Story = {
  name: '同意欄・必須エラー',
  args: { ...ConsentUnchecked.args, validate: true },
};
export const Confirm: Story = { name: '04 確認', args: { step: 'confirm' } };
export const Sending: Story = { name: '05 送信中', args: { step: 'sending' } };
export const Slow: Story = {
  name: '06 送信が長引いたとき',
  args: { step: 'sending', slow: true },
};
export const Offline: Story = {
  name: '07 通信なし',
  args: { step: 'offline' },
};
export const Failure: Story = {
  name: '08 送信失敗',
  args: { step: 'failure' },
};
export const Unknown: Story = {
  name: '09 応答なし',
  args: { step: 'unknown' },
};
export const Success: Story = {
  name: '10 送信完了',
  args: { step: 'success' },
};
export const Partial: Story = {
  name: '11 確認メールのみ失敗',
  args: { step: 'partial' },
};

import type { FieldErrors, UseFormRegister } from 'react-hook-form';

import type { ContactFormValues } from '@/constants/contact';
import s from '@/styles/contact.module.css';

const fields = [
  { name: 'name', label: 'お名前', autoComplete: 'name' },
  { name: 'email', label: 'メールアドレス', autoComplete: 'email' },
  { name: 'message', label: 'お問い合わせ内容', autoComplete: 'off' },
] as const;

type Props = {
  editing: boolean;
  values: ContactFormValues;
  register: UseFormRegister<ContactFormValues>;
  errors: FieldErrors<ContactFormValues>;
};

export default function InputFields({
  editing,
  values,
  register,
  errors,
}: Props) {
  return fields.map(({ name, label, autoComplete }) => {
    const id = 'contact-' + name;
    const error = errors[name]?.message;
    const attributes = {
      ...register(name),
      id,
      autoComplete,
      'aria-required': true,
      'aria-invalid': !!error,
      'aria-describedby': error ? id + '-error' : undefined,
      hidden: !editing,
      readOnly: !editing,
    };
    return (
      <div key={name} className={s.field} data-field={name}>
        {editing ? <label htmlFor={id}>{label}</label> : <span>{label}</span>}
        <div className={s.control} data-invalid={!!error}>
          {name === 'message' ? (
            <textarea {...attributes} />
          ) : (
            <input {...attributes} type={name === 'email' ? 'email' : 'text'} />
          )}
          {!editing && <p>{values[name]}</p>}
        </div>
        <div className={s.error} id={id + '-error'} aria-live="polite">
          {editing && error}
        </div>
      </div>
    );
  });
}

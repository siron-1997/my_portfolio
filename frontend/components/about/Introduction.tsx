import { ViewTransition } from 'react';

import {
  ABOUT_PORTAL_TITLE,
  INTRODUCTION,
  PRINCIPLES,
} from '@/constants/about';
import s from '@/styles/about.module.css';

import ProfileImage from './ProfileImage';

export default function Introduction() {
  return (
    <>
      <div className={s.hero}>
        <ViewTransition name="about-heading" default="none" share="about-title">
          <h1>{ABOUT_PORTAL_TITLE}</h1>
        </ViewTransition>
        <ProfileImage />
        <div className={s.intro}>
          <h2 data-reveal="name">{INTRODUCTION.title}</h2>
          <p data-reveal="bio">{INTRODUCTION.description}</p>
        </div>
      </div>
      <div className={s.principles}>
        {PRINCIPLES.map(({ title, description }) => (
          <section key={title} data-reveal="principle">
            <h2>{title}</h2>
            <p>{description}</p>
          </section>
        ))}
      </div>
    </>
  );
}
